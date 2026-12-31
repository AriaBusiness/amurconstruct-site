// Shared three.js helpers for the exterior (house3d.js) and interior (interior3d.js) scenes.
// Looks: "#hex" = plain colour, "@texture" or "@texture#tint" = procedural texture from textures.js.
(function () {
  window.SAH = window.SAH || {};
  const matCache = new Map();
  const texCache = new Map();
  const glowMats = new Set(); // emissive materials that get brighter at night
  let maxAniso = 4;
  let waterMaterial = null, waterNormalTex = null;

  function parseLook(look) {
    if (typeof look !== "string" || look[0] !== "@") return null;
    const [id, tint] = look.slice(1).split("#");
    return { id, tint: tint ? "#" + tint : null };
  }

  const texLoader = () => (texLoader.l = texLoader.l || new THREE.TextureLoader());
  function loadTex(url, srgb) {
    const t = texLoader().load(url);
    if (srgb) t.encoding = THREE.sRGBEncoding;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    return t;
  }

  // Texture set for a look id: photo PBR set (Poly Haven) when available, else a procedural canvas.
  function textures(id) {
    if (texCache.has(id)) return texCache.get(id);
    const ph = SAH.Tex && SAH.Tex.ph && SAH.Tex.ph(id);
    if (ph && usePhotos) {
      const base = "assets/ph/tex/" + ph.id + "/";
      const res = {
        map: loadTex(base + "diff.jpg", true), normal: loadTex(base + "nor.jpg"), rough: loadTex(base + "rough.jpg"),
        info: { size: ph.size, bump: 0, rough: 1, tint: ph.tint }
      };
      texCache.set(id, res);
      return res;
    }
    const c = SAH.Tex && SAH.Tex.canvas(id);
    if (!c) return null;
    const map = new THREE.CanvasTexture(c);
    map.encoding = THREE.sRGBEncoding;
    const bump = new THREE.CanvasTexture(c);
    [map, bump].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; });
    const res = { map, bump, info: SAH.Tex.info(id) };
    texCache.set(id, res);
    return res;
  }

  const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();

  function mat(look, o) {
    o = o || {};
    const key = look + JSON.stringify(o);
    if (matCache.has(key)) return matCache.get(key);
    const p = parseLook(look);
    const common = {
      transparent: !!o.opacity,
      opacity: o.opacity || 1,
      side: o.double ? THREE.DoubleSide : THREE.FrontSide,
      emissive: o.emissive ? lin(o.emissive) : new THREE.Color(0),
      emissiveIntensity: o.emissive ? (o.ei || 1) : 0,
      flatShading: !!o.flat
    };
    let m;
    const t = p && textures(p.id);
    if (t) {
      const tint = p.tint || t.info.tint;
      m = new THREE.MeshStandardMaterial(Object.assign(common, {
        color: tint ? lin(tint) : 0xffffff,
        map: t.map,
        roughness: o.rough != null ? o.rough : t.info.rough,
        metalness: o.metal != null ? o.metal : (t.info.metal || 0)
      }));
      if (t.normal) { m.normalMap = t.normal; m.roughnessMap = t.rough; m.normalScale = new THREE.Vector2(1, 1); }
      else { m.bumpMap = t.bump; m.bumpScale = t.info.bump; }
    } else {
      m = new THREE.MeshStandardMaterial(Object.assign(common, {
        color: lin(p ? "#999999" : look),
        roughness: o.rough != null ? o.rough : 0.85,
        metalness: o.metal || 0
      }));
    }
    if (o.glow) { m.userData.dayEi = m.emissiveIntensity; m.userData.nightEi = o.glow; glowMats.add(m); }
    matCache.set(key, m);
    return m;
  }

  // Planar UVs in metres: u along the surface horizontally, v up the wall / slope.
  function planarUV(geo, size) {
    const pos = geo.attributes.position, nor = geo.attributes.normal;
    const uv = new Float32Array(pos.count * 2);
    const n = new THREE.Vector3(), p = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < pos.count; i++) {
      n.fromBufferAttribute(nor, i); p.fromBufferAttribute(pos, i);
      t.crossVectors(up, n);
      if (t.lengthSq() < 1e-6) t.set(1, 0, 0); else t.normalize();
      s.crossVectors(n, t).normalize();
      if (Math.abs(n.y) > 0.999) s.set(0, 0, -1);
      uv[i * 2] = p.dot(t) / size;
      uv[i * 2 + 1] = p.dot(s) / size;
    }
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return geo;
  }

  function skin(geo, look) {
    const p = parseLook(look);
    if (!p || !SAH.Tex) return geo;
    const ph = usePhotos && SAH.Tex.ph && SAH.Tex.ph(p.id);
    const info = ph || SAH.Tex.info(p.id);
    if (info) {
      if (!geo.attributes.normal) geo.computeVertexNormals();
      planarUV(geo, info.size);
    }
    return geo;
  }

  // ---- glTF models (Poly Haven, real-world metres) ----
  const modelCache = new Map();
  // Decorative models (plants, stones, furniture) start loading a moment after the first one is asked for,
  // so the house itself (walls, roof, ground textures and sky) gets the connection first.
  let modelGate = null;
  const waitGate = () => modelGate || (modelGate = new Promise((r) => setTimeout(r, 1500)));
  function loadModel(id) {
    if (!modelCache.has(id)) {
      modelCache.set(id, waitGate().then(() => new Promise((resolve) => {
        if (!THREE.GLTFLoader || !usePhotos) return resolve(null);
        new THREE.GLTFLoader().load("assets/ph/models/" + id + "/" + id + ".gltf", (g) => {
          g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material && o.material.map) o.material.map.anisotropy = maxAniso; } });
          resolve(g.scene);
        }, undefined, () => resolve(null));
      })));
    }
    return modelCache.get(id);
  }
  // Places a clone of a model into parent (async). o: { x, y, z, ry, s, fallback(group) }
  function model(id, parent, o) {
    o = o || {};
    const holder = new THREE.Group();
    holder.position.set(o.x || 0, o.y || 0, o.z || 0);
    holder.rotation.y = o.ry || 0;
    if (o.s) holder.scale.setScalar(o.s);
    parent.add(holder);
    loadModel(id).then((scene) => {
      if (scene) holder.add(scene.clone(true));
      else if (o.fallback) o.fallback(holder);
    });
    return holder;
  }

  // ---- HDRI sky + environment ----
  function loadHDR(renderer, file, cb) {
    if (!THREE.RGBELoader || !usePhotos) return cb(null);
    new THREE.RGBELoader().setDataType(THREE.HalfFloatType).load("assets/ph/hdri/" + file + ".hdr", (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      const pm = new THREE.PMREMGenerator(renderer);
      const env = pm.fromEquirectangular(tex).texture;
      pm.dispose();
      cb({ background: tex, env });
    }, undefined, () => cb(null));
  }

  // Photo assets need http(s): browsers block WebGL textures from file:// pages.
  const usePhotos = location.protocol !== "file:";

  function mesh(geo, m, parent, shadow) {
    const me = new THREE.Mesh(geo, m);
    me.castShadow = shadow !== false;
    me.receiveShadow = true;
    parent.add(me);
    return me;
  }

  // Box whose bottom sits at y.
  function box(w, h, d, look, x, y, z, parent, o) {
    const me = mesh(skin(new THREE.BoxGeometry(w, h, d), look), mat(look, o), parent);
    me.position.set(x || 0, (y || 0) + h / 2, z || 0);
    return me;
  }

  function cyl(r, h, look, x, y, z, parent, o, seg, r2) {
    const me = mesh(skin(new THREE.CylinderGeometry(r2 != null ? r2 : r, r, h, seg || 16), look), mat(look, o), parent);
    me.position.set(x, y + h / 2, z);
    return me;
  }

  function sphere(r, look, x, y, z, parent, o, detail) {
    const me = mesh(new THREE.IcosahedronGeometry(r, detail == null ? 1 : detail), mat(look, Object.assign({ flat: true }, o)), parent);
    me.position.set(x, y, z);
    return me;
  }

  function geoFromTris(points) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
    g.computeVertexNormals();
    return g;
  }

  // Many identical boxes in one draw call: items = [[x, y(bottom), z, rotY]].
  function instBoxes(items, w, h, d, look, parent, o) {
    if (!items.length) return null;
    const im = new THREE.InstancedMesh(skin(new THREE.BoxGeometry(w, h, d), look), mat(look, o), items.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    items.forEach(([x, y, z, ry], i) => {
      q.setFromAxisAngle(up, ry || 0);
      m4.compose(new THREE.Vector3(x, y + h / 2, z), q, sc);
      im.setMatrixAt(i, m4);
    });
    im.castShadow = true; im.receiveShadow = true;
    parent.add(im);
    return im;
  }

  function glassMat() {
    if (matCache.has("glass")) return matCache.get("glass");
    const m = new THREE.MeshStandardMaterial({ color: lin("#25323c"), metalness: 0.9, roughness: 0.06, envMapIntensity: 1.2, emissive: lin("#ffcf8f"), emissiveIntensity: 0 });
    m.userData.dayEi = 0; m.userData.nightEi = 0.55;
    glowMats.add(m);
    matCache.set("glass", m);
    return m;
  }

  // Clear water with moving ripples (normal map scrolled every frame by tickWater).
  function waterMat() {
    if (waterMaterial) return waterMaterial;
    if (SAH.Tex && SAH.Tex.waterNormal) {
      waterNormalTex = new THREE.CanvasTexture(SAH.Tex.waterNormal());
      waterNormalTex.wrapS = waterNormalTex.wrapT = THREE.RepeatWrapping;
      waterNormalTex.repeat.set(0.35, 0.35);
    }
    waterMaterial = new THREE.MeshStandardMaterial({
      color: lin("#3fa7d6"), transparent: true, opacity: 0.6, roughness: 0.04, metalness: 0.2, envMapIntensity: 1.5,
      normalMap: waterNormalTex || null, normalScale: new THREE.Vector2(0.6, 0.6),
      emissive: lin("#2ad4ff"), emissiveIntensity: 0
    });
    return waterMaterial;
  }
  function tickWater(dt) {
    if (waterNormalTex) { waterNormalTex.offset.x += dt * 0.018; waterNormalTex.offset.y += dt * 0.011; }
  }

  function setNightMaterials(night, poolGlow) {
    glowMats.forEach((m) => { m.emissiveIntensity = night ? m.userData.nightEi : m.userData.dayEi; });
    if (waterMaterial) waterMaterial.emissiveIntensity = night && poolGlow ? 0.9 : 0;
  }

  SAH.Kit = {
    setAniso: (n) => (maxAniso = n), lin, mat, skin, mesh, box, cyl, sphere, geoFromTris, instBoxes,
    glassMat, waterMat, tickWater, setNightMaterials, parseLook, model, loadModel, loadHDR, photos: () => usePhotos
  };
})();
