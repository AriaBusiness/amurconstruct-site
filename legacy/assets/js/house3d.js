// Procedural exterior 3D (three.js r128). Rebuilt from the configurator state: project size, floors,
// roof, facade, windows, garage (incl. under the house), summer kitchen types, kids zone, landscape styles,
// fence types, garden lighting with a day/night switch, pool shapes and water features with moving ripples.
// It is a sketch for the client — the architect's real .glb models replace it later.
(function () {
  window.SAH = window.SAH || {};
  const K = () => SAH.Kit;

  let scene, camera, renderer, controls, root, sun, hemi, moon;
  let skyDay = null, skyNight = null, envDay = null, envNight = null;
  let lastKey = "", lastProject = "", resumeTimer = null, interacted = false, onFirst = null;
  let night = false, nightLights = [], poolGlow = false, active = true, lastT = 0;
  let treeSpots = []; // trees planted in the current build (for tree uplights)
  const MAX_LIGHTS = 18;
  // Seeded random so the scene looks the same after every rebuild.
  let seed = 42;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  const COL = {
    plinth: "@concrete", frame: "#2a2d31", door: "#2b2e33", sill: "#d8d4cc",
    stone: "@stoneDark", slab: "#3b3f45", deck: "@deck", paving: "@paving", drive: "@drive",
    grassOn: "@grass", grassOff: "@grassDry", outside: "@grassDry#e9ebe0",
    poolDeck: "@travertine", fencePost: "#2a2d31", gate: "#30343a", metal: "#26292d",
    trunk: "#6b4a2f", leaves: ["#4f7d3a", "#5f8f42", "#46703a", "#6a9a4a"], cypress: "#3e6334", olive: "#8a9a6e",
    solar: "#1c2b4a", lamp: "#ffd38a", white: "#f4f4f2", carBody: "#e9eaec", tire: "#1d1f22",
    wood: "@wood", fascia: "#e7e6e2", gravel: "@gravel", clay: "#b5784e",
    roof: { metal: "@roof_metal", soft: "@roof_soft", ceramic: "@roof_ceramic" }
  };

  // Local shorthands: default parent is the rebuilt root group.
  const box = (w, h, d, look, x, y, z, parent, o) => K().box(w, h, d, look, x, y, z, parent || root, o);
  const cyl = (r, h, look, x, y, z, parent, o, seg, r2) => K().cyl(r, h, look, x, y, z, parent || root, o, seg, r2);
  const ball = (r, look, x, y, z, parent, o, det) => K().sphere(r, look, x, y, z, parent || root, o, det);
  const mesh = (geo, m, parent, shadow) => K().mesh(geo, m, parent || root, shadow);
  const mat = (look, o) => K().mat(look, o);
  const skin = (geo, look) => K().skin(geo, look);

  // Lamp that glows at night (+ optional real point light, limited count for speed).
  function lampGlow(w, h, d, x, y, z, withLight, color) {
    const c = color || COL.lamp;
    box(w, h, d, c, x, y, z, root, { emissive: c, ei: 0.25, glow: 2.2 });
    if (withLight && nightLights.length < MAX_LIGHTS) {
      const l = new THREE.PointLight(c, 1.8, 10, 2);
      l.position.set(x, y + h + 0.15, z);
      l.visible = night;
      root.add(l);
      nightLights.push(l);
    }
  }

  // ------------------------------------------------------------------ init
  function init(el, onFirstInteract) {
    if (!window.THREE || !THREE.OrbitControls || !SAH.Kit) return false;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch (e) { return false; }
    if (!renderer.getContext()) return false;

    onFirst = onFirstInteract;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    K().setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
    el.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    if (SAH.Tex) {
      skyDay = new THREE.CanvasTexture(SAH.Tex.sky());
      skyNight = new THREE.CanvasTexture(SAH.Tex.nightSky());
      [skyDay, skyNight].forEach((t) => { t.mapping = THREE.EquirectangularReflectionMapping; t.encoding = THREE.sRGBEncoding; });
      envDay = pmrem.fromEquirectangular(skyDay).texture;
      envNight = pmrem.fromEquirectangular(skyNight).texture;
    }
    pmrem.dispose();
    // Real photographed skies (HDRI) replace the drawn ones as soon as they load.
    K().loadHDR(renderer, "kloofendal_48d_partly_cloudy_puresky", (r) => { if (r) { skyDay = r.background; envDay = r.env; applyNight(); } });
    // The night sky (1.7 MB) is loaded only when night mode is first turned on — see applyNight().

    camera = new THREE.PerspectiveCamera(38, 1, 0.5, 800);
    camera.position.set(34, 20, 38);

    hemi = new THREE.HemisphereLight(0xdfeaf5, 0x8b8f72, 0.35);
    scene.add(hemi);
    sun = new THREE.DirectionalLight(0xfff0d9, 1.6);
    sun.position.set(32, 46, 22);
    sun.castShadow = true;
    const small = Math.min(window.innerWidth, window.innerHeight) < 700;
    sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 140 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);
    moon = new THREE.DirectionalLight(0x8fa6d8, 0.1);
    moon.position.set(-30, 40, -20);
    moon.visible = false;
    scene.add(moon);

    const g = mesh(skin(new THREE.PlaneGeometry(400, 400), COL.outside), mat(COL.outside), scene, false);
    g.rotation.x = -Math.PI / 2;
    g.position.y = -0.03;

    root = new THREE.Group();
    scene.add(root);
    applyNight();

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 10;
    controls.maxDistance = 110;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.6;
    controls.target.set(0, 3, 0);
    controls.addEventListener("start", () => {
      controls.autoRotate = false;
      clearTimeout(resumeTimer);
      if (!interacted) { interacted = true; if (onFirst) onFirst(); }
    });
    controls.addEventListener("end", () => {
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => (controls.autoRotate = true), 9000);
    });

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    if (window.ResizeObserver) new ResizeObserver(resize).observe(el);
    window.addEventListener("resize", resize);
    resize();

    (function tick(now) {
      requestAnimationFrame(tick);
      if (!active) return;
      const dt = Math.min(0.05, ((now || 0) - lastT) / 1000);
      lastT = now || 0;
      K().tickWater(dt);
      controls.update();
      renderer.render(scene, camera);
    })(0);
    return true;
  }

  let nightHdrRequested = false;
  function applyNight() {
    if (!scene) return;
    if (night && !nightHdrRequested) {
      nightHdrRequested = true;
      K().loadHDR(renderer, "rogland_clear_night", (r) => { if (r) { skyNight = r.background; envNight = r.env; applyNight(); } });
    }
    scene.background = (night ? skyNight : skyDay) || new THREE.Color(night ? "#0b1020" : "#e6ecf1");
    scene.environment = night ? envNight : envDay;
    scene.fog = night ? new THREE.Fog(K().lin("#0d121d"), 70, 200) : new THREE.Fog(K().lin("#dfe6ea"), 110, 260);
    sun.visible = !night;
    moon.visible = night;
    hemi.intensity = night ? 0.05 : 0.35;
    renderer.toneMappingExposure = night ? 1.05 : 1.0;
    nightLights.forEach((l) => (l.visible = night));
    K().setNightMaterials(night, poolGlow);
  }

  function clear() {
    root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    while (root.children.length) root.remove(root.children[0]);
    nightLights = [];
    treeSpots = [];
  }

  // ------------------------------------------------------------------ house
  function facadeLook(catalog, id) {
    const f = catalog.steps.find((s) => s.id === "facade").fields[0].options.find((o) => o.id === id);
    if (!f) return "@plaster";
    return f.id === "combined" ? "@plaster" : "@" + (f.tex || "plaster");
  }

  // Window/door/panel on one side of the house. u = offset along the side, y = bottom.
  function opening(dims, side, u, y, ow, oh, kind) {
    const { w, d } = dims;
    const g = new THREE.Group();
    const e = 0.03;
    if (kind === "door") {
      box(ow + 0.16, oh + 0.08, 0.1, COL.frame, 0, 0, 0, g, { rough: 0.5 });
      box(ow, oh, 0.12, "@wood#8a8a8a", 0, 0, 0.02, g, { rough: 0.6 });
      box(0.05, 0.9, 0.05, "#b9bcc0", ow * 0.36, oh * 0.4, 0.1, g, { metal: 0.8, rough: 0.25 });
      const gl = mesh(new THREE.BoxGeometry(0.22, oh * 0.8, 0.1), K().glassMat(), g);
      gl.position.set(-ow * 0.32, oh * 0.5, 0.04);
    } else if (kind === "garageDoor") {
      box(ow + 0.2, oh + 0.1, 0.08, COL.frame, 0, 0, 0, g);
      box(ow, oh, 0.1, "#6b7178", 0, 0, 0.02, g, { rough: 0.4, metal: 0.5 });
      for (let l = 1; l < 6; l++) box(ow, 0.025, 0.12, "#50555b", 0, (oh / 6) * l, 0.03, g);
    } else if (kind === "slider") {
      // Glass sliding door: two framed panels (one in front of the other), long handle, threshold.
      const alu = "#8f959b", o = { rough: 0.35, metal: 0.5 };
      box(ow + 0.16, oh + 0.08, 0.1, COL.frame, 0, 0, 0, g, { rough: 0.45, metal: 0.2 });
      const pw = ow / 2 + 0.04;
      [[-1, 0.06], [1, 0.12]].forEach(([sd, z]) => {
        const px = sd * (ow / 4 - 0.02);
        const gl = mesh(new THREE.BoxGeometry(pw - 0.14, oh - 0.14, 0.03), K().glassMat(), g);
        gl.position.set(px, oh / 2, z);
        box(pw, 0.07, 0.06, alu, px, 0, z, g, o);
        box(pw, 0.07, 0.06, alu, px, oh - 0.07, z, g, o);
        [px - pw / 2 + 0.035, px + pw / 2 - 0.035].forEach((x) => box(0.07, oh, 0.06, alu, x, 0, z, g, o));
      });
      box(0.045, 0.7, 0.05, "#d0d3d6", -pw / 2 + 0.2, oh * 0.32, 0.17, g, { metal: 0.85, rough: 0.2 }); // handle
      box(ow + 0.3, 0.05, 0.32, COL.sill, 0, -0.05, 0.12, g, { rough: 0.7 }); // threshold
    } else if (kind === "panel") {
      box(ow, oh, 0.08, COL.wood, 0, 0, 0, g);
    } else if (kind === "stone") {
      box(ow, oh, 0.1, COL.stone, 0, 0, 0, g);
    } else {
      box(ow + 0.14, oh + 0.14, 0.1, COL.frame, 0, -0.07, 0, g, { rough: 0.45, metal: 0.2 });
      const gl = mesh(new THREE.BoxGeometry(ow, oh, 0.12), K().glassMat(), g);
      gl.position.set(0, oh / 2, 0.02);
      if (ow > 1.2) box(0.06, oh, 0.14, COL.frame, 0, 0, 0.03, g);
      box(ow + 0.26, 0.06, 0.24, COL.sill, 0, -0.12, 0.08, g, { rough: 0.7 });
    }
    if (side === "front") { g.position.set(u, y, d / 2 + e); }
    if (side === "back") { g.position.set(u, y, -d / 2 - e); g.rotation.y = Math.PI; }
    if (side === "left") { g.position.set(-w / 2 - e, y, u); g.rotation.y = -Math.PI / 2; }
    if (side === "right") { g.position.set(w / 2 + e, y, u); g.rotation.y = Math.PI / 2; }
    root.add(g);
    return g;
  }

  function buildHouse(s, catalog) {
    const proj = catalog.projects.find((p) => p.id === s.project) || catalog.projects[0];
    const reno = s.service === "renovation";
    const floors = reno ? proj.floors : s.floors || proj.floors;
    const factor = { "1": 1, mansard: 1.55, "2": 1.9 }[floors] || 1;
    const area = Math.min(1500, Math.max(30, +s.area || proj.area));
    const fa = area / factor;
    const w = Math.min(30, Math.max(7, Math.sqrt(fa * proj.aspect)));
    const d = Math.min(26, Math.max(6, fa / w));

    const underGarage = !reno && s.garage === "under";
    const storey = 3.1, base = underGarage ? 2.4 : 0.45;
    const wallH = floors === "2" ? storey * 2 : floors === "mansard" ? storey + 0.9 : storey;
    const top = base + wallH;
    const facade = reno ? "combined" : s.facade;
    const wallLook = facadeLook(catalog, facade);
    const combined = facade === "combined";
    const dims = { w, d };

    // Plinth (a full basement storey when the garage is under the house) + walls
    box(w + 0.2, base, d + 0.2, underGarage ? COL.stone : COL.plinth, 0, 0, 0);
    box(w, wallH, d, wallLook, 0, base, 0);
    if (floors === "2") box(w + 0.08, 0.22, d + 0.08, COL.sill, 0, base + storey - 0.11, 0);
    if (underGarage) {
      box(w + 0.3, 0.18, d + 0.3, COL.sill, 0, base - 0.18, 0); // slab edge between basement and ground floor
      opening(dims, "front", -w / 2 + 2.2, 0, Math.min(3.4, w * 0.32), 2.15, "garageDoor");
    }

    if (combined) {
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) =>
        box(0.7, wallH, 0.7, COL.stone, sx * (w / 2 - 0.3), base, sz * (d / 2 - 0.3)));
    }

    const pano = s.windows === "panoramic";
    const rows = floors === "2" ? 2 : 1;
    [["front", w], ["back", w], ["left", d], ["right", d]].forEach(([side, len]) => {
      const count = Math.max(1, Math.floor((len - 1.5) / 3.3));
      const step = len / (count + 1);
      for (let r = 0; r < rows; r++) {
        for (let k = 1; k <= count; k++) {
          const u = -len / 2 + step * k;
          if (side === "front" && r === 0 && Math.abs(u) < 1.9) continue;
          // Keep the back wall free where the terrace door goes.
          if (side === "back" && r === 0 && s.terrace && !reno && u < -w / 2 + Math.min(w * 0.6, 9) + 0.2) continue;
          const big = pano && (r === 0 || side === "back");
          const ow = big ? Math.min(2.4, step - 0.6) : Math.min(1.5, step - 0.6);
          const oh = big ? (r === 0 ? 2.4 : 1.9) : 1.5;
          const sill = base + r * storey + (big ? (r === 0 ? 0.25 : 0.6) : 0.95);
          if (combined && side === "front" && r === 0 && !big) opening(dims, side, u, base, ow + 0.6, sill - base - 0.12, "stone");
          opening(dims, side, u, sill, ow, oh, "win");
        }
      }
    });

    // Terrace: glass sliding door from the living room onto the terrace (back wall).
    if (s.terrace && !reno) {
      const tw = Math.min(w * 0.6, 9), dwid = Math.min(3.2, tw - 1.0);
      opening(dims, "back", -w / 2 + tw / 2, base + 0.02, dwid, 2.45, "slider");
    }
    // Entrance: panel, door, canopy and steps (a full staircase when the house stands on a garage storey).
    if (combined) opening(dims, "front", 0, base, 3.2, storey - 0.1, "panel");
    opening(dims, "front", 0, base, 1.15, 2.3, "door");
    box(3.8, 0.16, 1.8, COL.slab, 0, base + 2.85, d / 2 + 0.9);
    if (underGarage) {
      box(3.4, 0.2, 1.6, COL.paving, 0, base - 0.2, d / 2 + 0.8);
      const n = Math.ceil((base - 0.2) / 0.18);
      for (let k = 0; k < n; k++) box(2.2, (base - 0.2) - k * 0.18, 0.32, COL.paving, 0.6, 0, d / 2 + 1.6 + k * 0.32);
      [-1.75].forEach((x) => box(0.22, 2.85, 0.22, COL.slab, x, base, d / 2 + 1.65));
    } else {
      [-1.75, 1.75].forEach((x) => box(0.22, 2.85, 0.22, COL.slab, x, base, d / 2 + 1.65));
      box(3.4, 0.22, 1.3, COL.paving, 0, 0, d / 2 + 0.75);
    }

    // Roof
    const roofShape = reno ? proj.roof : s.roofShape || proj.roof;
    const roofLook = COL.roof[s.roofMaterial] || COL.roof.metal;
    const o = 0.6, RW = w + 2 * o, RD = d + 2 * o;
    const roofInfo = { shape: roofShape, top, w, d, RW, RD, rh: 0 };

    if (roofShape === "hip") {
      const rh = Math.min(w, d) * (floors === "mansard" ? 0.42 : 0.28);
      roofInfo.rh = rh;
      const A = [-RW / 2, 0, RD / 2], B = [RW / 2, 0, RD / 2], Cc = [RW / 2, 0, -RD / 2], D = [-RW / 2, 0, -RD / 2];
      let pts;
      if (RW >= RD) {
        const r = (RW - RD) / 2, E = [-r, rh, 0], F = [r, rh, 0];
        pts = [A, B, F, A, F, E, Cc, D, E, Cc, E, F, D, A, E, B, Cc, F];
        roofInfo.ridge = "x"; roofInfo.r = r;
      } else {
        const r = (RD - RW) / 2, E = [0, rh, r], F = [0, rh, -r];
        pts = [A, B, E, B, Cc, F, B, F, E, Cc, D, F, D, A, E, D, E, F];
        roofInfo.ridge = "z"; roofInfo.r = r;
      }
      const m = mesh(skin(K().geoFromTris(pts), roofLook), mat(roofLook, { double: true }));
      m.position.y = top;
      box(RW + 0.04, 0.24, RD + 0.04, COL.fascia, 0, top - 0.24, 0);
    } else if (roofShape === "gable") {
      const rh = (w / 2) * (floors === "mansard" ? 1.05 : 0.7);
      roofInfo.rh = rh;
      const L1 = [-RW / 2, 0, RD / 2], L2 = [-RW / 2, 0, -RD / 2], R1 = [RW / 2, 0, RD / 2], R2 = [RW / 2, 0, -RD / 2];
      const T1 = [0, rh, RD / 2], T2 = [0, rh, -RD / 2];
      const m = mesh(skin(K().geoFromTris([L1, T1, T2, L1, T2, L2, R1, R2, T2, R1, T2, T1]), roofLook), mat(roofLook, { double: true }));
      m.position.y = top;
      const hs = rh * (o / (RW / 2));
      const shape = new THREE.Shape();
      shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(w / 2, hs); shape.lineTo(0, rh * 0.985); shape.lineTo(-w / 2, hs); shape.closePath();
      [d / 2, -d / 2].forEach((z, i) => {
        const gm = mesh(skin(new THREE.ShapeGeometry(shape), wallLook), mat(wallLook, { double: true }));
        gm.position.set(0, top, z);
        if (i) gm.rotation.y = Math.PI;
      });
      if (floors === "mansard" || rh > 3.2) {
        const gw = pano ? 2.2 : 1.4, gh = pano ? 1.9 : 1.4;
        if (combined) opening(dims, "front", 0, top + 0.2, gw + 1.2, Math.min(rh * 0.75, gh + 1.2), "panel");
        opening(dims, "front", 0, top + 0.5, gw, gh, "win");
        opening(dims, "back", 0, top + 0.5, gw, gh, "win");
      }
      box(0.3, 0.3, RD + 0.1, "#30343a", 0, top + rh - 0.12, 0);
      roofInfo.ridge = "z";
    } else {
      box(w + 0.5, 0.28, d + 0.5, COL.slab, 0, top, 0);
      const ph = 0.55;
      box(w + 0.5, ph, 0.22, wallLook, 0, top + 0.28, d / 2 + 0.14);
      box(w + 0.5, ph, 0.22, wallLook, 0, top + 0.28, -d / 2 - 0.14);
      box(0.22, ph, d + 0.5, wallLook, -w / 2 - 0.14, top + 0.28, 0);
      box(0.22, ph, d + 0.5, wallLook, w / 2 + 0.14, top + 0.28, 0);
      box(w + 0.6, 0.06, d + 0.6, COL.sill, 0, top + 0.83, 0);
      roofInfo.rh = 0.28;
      if (roofShape === "flatUsable") {
        box(w * 0.62, 0.06, d * 0.62, COL.deck, w * 0.08, top + 0.28, d * 0.08);
        const glass = { opacity: 0.3, rough: 0.05, metal: 0.6 };
        box(w + 0.3, 0.95, 0.05, "#a9d1e6", 0, top + 0.89, d / 2 + 0.14, root, glass);
        box(0.05, 0.95, d + 0.3, "#a9d1e6", w / 2 + 0.14, top + 0.89, 0, root, glass);
        box(3, 2.5, 3, wallLook, -w / 2 + 1.8, top + 0.28, -d / 2 + 1.8);
        box(3.4, 0.2, 3.4, COL.slab, -w / 2 + 1.8, top + 2.78, -d / 2 + 1.8);
        box(2.2, 0.45, 0.9, "#e9e5dc", w * 0.15, top + 0.34, d * 0.2);
        box(0.9, 0.45, 2.2, "#e9e5dc", w * 0.15 + 1.6, top + 0.34, d * 0.2 - 0.6);
        cyl(0.04, 2.2, "#c9c6bf", w * 0.15 + 0.6, top + 0.34, d * 0.2 + 1.2, root, null, 8);
        const um = mesh(new THREE.ConeGeometry(1.4, 0.5, 8), mat("#f1efe9", { flat: true }));
        um.position.set(w * 0.15 + 0.6, top + 2.6, d * 0.2 + 1.2);
      }
    }

    return { w, d, top, base, storey, floors, roof: roofInfo, wallLook, underGarage };
  }

  // ------------------------------------------------------------------ plants
  // Realistic code-built plants: bark-textured trunks and crowns made of hundreds of
  // transparent leaf cards (the technique games and archviz use), with soft outward normals.
  const leafMats = {};
  function leafMaterial(kind) {
    if (leafMats[kind]) return leafMats[kind];
    const tex = new THREE.CanvasTexture(SAH.Tex.leaves(kind));
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.82, metalness: 0 });
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.42 });
    return (leafMats[kind] = { m, d });
  }
  function canopy(kind, cx, cy, cz, rx, ry, rz, count, size) {
    const pos = [], nor = [], uv = [];
    const q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), n = new THREE.Vector3();
    const C = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], IDX = [0, 1, 2, 0, 2, 3];
    for (let i = 0; i < count; i++) {
      let x, y, z;
      do { x = rand() * 2 - 1; y = rand() * 2 - 1; z = rand() * 2 - 1; } while (x * x + y * y + z * z > 1);
      const k = 0.45 + 0.55 * Math.cbrt(rand()); // more leaves near the surface of the crown
      const px = cx + x * rx * k, py = cy + y * ry * k, pz = cz + z * rz * k;
      e.set(rand() * Math.PI, rand() * Math.PI * 2, rand() * Math.PI);
      q.setFromEuler(e);
      const s = size * (0.7 + rand() * 0.6);
      IDX.forEach((j) => {
        p.set(C[j][0] * s, C[j][1] * s, 0).applyQuaternion(q).add(new THREE.Vector3(px, py, pz));
        pos.push(p.x, p.y, p.z);
        n.set((p.x - cx) / rx, (p.y - cy) / ry + 0.6, (p.z - cz) / rz).normalize();
        nor.push(n.x, n.y, n.z);
        uv.push(C[j][0] + 0.5, C[j][1] + 0.5);
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    const lm = leafMaterial(kind);
    const me = new THREE.Mesh(g, lm.m);
    me.customDepthMaterial = lm.d;
    me.castShadow = true; me.receiveShadow = true;
    root.add(me);
    return me;
  }
  function trunk(x, z, h, r0, r1, tilt) {
    const t = cyl(r0, h, "@bark", x, 0, z, root, { rough: 1 }, 9, r1);
    if (tilt) { t.rotation.z = tilt; t.position.x += Math.sin(tilt) * h * -0.5; }
    return t;
  }
  function branch(x, y, z, len, r, ay, az) {
    const b = cyl(r, len, "@bark", 0, 0, 0, root, { rough: 1 }, 6, r * 0.6);
    b.geometry.translate(0, len / 2, 0);
    b.position.set(x, y, z);
    b.rotation.set(0, ay, az);
  }
  // Broad-leaf tree (fruit = apricot / pomegranate dots in the crown)
  function tree(x, z, sc, fruit) {
    sc = sc || 1;
    const h = 2.4 * sc;
    treeSpots.push({ x, z, top: h + 2.6 * sc });
    trunk(x, z, h, 0.13 * sc, 0.2 * sc);
    for (let k = 0; k < 4; k++) branch(x, h * 0.75, z, 1.3 * sc, 0.07 * sc, rand() * Math.PI * 2, 0.6 + rand() * 0.4);
    const cy = h + 1.1 * sc;
    ball(1.25 * sc, "#2b4a20", x, cy, z, root, { rough: 1 }, 1).scale.y = 0.8;
    canopy(fruit ? "fruit" : "broad", x, cy, z, 1.9 * sc, 1.45 * sc, 1.9 * sc, Math.round(110 * sc), 1.15 * sc);
  }
  function cypress(x, z, sc) {
    sc = sc || 1;
    treeSpots.push({ x, z, top: 5.8 * sc, cyp: true });
    trunk(x, z, 0.8 * sc, 0.08 * sc, 0.12 * sc);
    const core = mesh(new THREE.ConeGeometry(0.32 * sc, 4.8 * sc, 8), mat("#13240f", { rough: 1 }), root, false);
    core.position.set(x, 3.0 * sc, z);
    canopy("conifer", x, 3.0 * sc, z, 0.6 * sc, 2.75 * sc, 0.6 * sc, Math.round(230 * sc), 0.7 * sc);
  }
  function olive(x, z) {
    treeSpots.push({ x, z, top: 3.4 });
    trunk(x, z, 1.7, 0.12, 0.2, 0.12);
    trunk(x + 0.25, z + 0.1, 1.5, 0.08, 0.13, -0.25);
    ball(0.9, "#56603f", x, 2.4, z, root, { rough: 1 }, 1).scale.y = 0.6;
    canopy("olive", x, 2.4, z, 1.7, 0.95, 1.7, 110, 1.0);
  }
  // Multi-stem tree for the modern garden
  function multiStem(x, z) {
    treeSpots.push({ x, z, top: 4.2 });
    [-0.3, 0, 0.3].forEach((o, i) => trunk(x + o, z + (i - 1) * 0.15, 3.0, 0.05, 0.08, o * 0.25));
    canopy("broad", x, 3.4, z, 1.6, 0.8, 1.6, 70, 0.9);
  }
  function bush(x, z, r, color) {
    r = r || 0.6;
    const kind = color === "#8a6fc0" ? "lavender" : "broad";
    ball(r * 0.75, kind === "lavender" ? "#4c5a3c" : "#2b4a20", x, r * 0.55, z, root, { rough: 1 }, 1).scale.y = 0.75;
    canopy(kind, x, r * 0.7, z, r, r * 0.75, r, Math.round(16 + r * 40), r * 0.95);
  }
  // Ornamental grass: real glTF model (Poly Haven), code fallback while offline.
  function grassTuft(x, z) {
    K().model("grass_medium_01", root, { x, z, ry: rand() * 6.28, s: 0.9 + rand() * 0.3, fallback: (g) => {
      for (let k = 0; k < 5; k++) { const c = mesh(new THREE.ConeGeometry(0.07, 0.8, 4), mat("#b9b47a", { flat: true }), g, false); c.position.set((rand() - 0.5) * 0.4, 0.4, (rand() - 0.5) * 0.4); }
    } });
  }
  // Flower bed: low leafy cards with colourful blossoms.
  function flowers(x1, x2, z, colors, step) {
    for (let x = x1; x <= x2; x += (step || 0.35) * 2.2) canopy("fruit", x, 0.28, z + (rand() - 0.5) * 0.3, 0.42, 0.22, 0.42, 9, 0.5);
  }

  // Modern electric crossover (Model Y-like proportions: 4.75 × 1.92 × 1.62 m, wheelbase 2.89 m), no brand marks.
  // Built along +x (front), then turned so the nose faces +z.
  let carMats = null;
  function carMaterials() {
    if (carMats) return carMats;
    const L = (h) => K().lin(h);
    carMats = {
      paint: new THREE.MeshPhysicalMaterial({ color: L("#f3f3f1"), metalness: 0.15, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.3 }),
      glass: new THREE.MeshPhysicalMaterial({ color: L("#0f1418"), metalness: 0.6, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 }),
      black: new THREE.MeshStandardMaterial({ color: L("#141516"), roughness: 0.55 }),
      tire: new THREE.MeshStandardMaterial({ color: L("#1b1c1e"), roughness: 0.9 }),
      rim: new THREE.MeshStandardMaterial({ color: L("#3a3d42"), metalness: 0.85, roughness: 0.3 }),
      head: mat("#f6f9ff", { emissive: "#eaf2ff", ei: 0.6, glow: 2.5 }),
      tail: mat("#5a0f12", { emissive: "#ff2a2a", ei: 0.35, glow: 1.8 })
    };
    return carMats;
  }
  function extrudeSide(points, depth, bevel, m, parent) {
    const sh = new THREE.Shape();
    sh.moveTo(points[0][0], points[0][1]);
    sh.splineThru(points.slice(1).map(([px, py]) => new THREE.Vector2(px, py)));
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 5, curveSegments: 48, steps: 1 });
    geo.translate(0, 0, -depth / 2);
    const me = new THREE.Mesh(geo, m);
    me.castShadow = true; me.receiveShadow = true;
    parent.add(me);
    return me;
  }
  function car(x, z, rotY) {
    const M = carMaterials();
    const g = new THREE.Group(), body = new THREE.Group();
    // Lower body up to the belt line, rounded with a bevel
    extrudeSide([
      [-2.3, 0.32], [-2.38, 0.55], [-2.36, 0.86], [-2.28, 1.0], [-1.6, 1.06], [0.3, 1.08], [1.2, 1.05],
      [1.75, 0.98], [2.15, 0.86], [2.36, 0.7], [2.36, 0.48], [2.25, 0.32], [1.9, 0.3], [0.0, 0.3], [-1.9, 0.3]
    ], 1.78, 0.07, M.paint, body);
    // Fastback glass greenhouse: long raked rear glass, peak above the B-pillar, steep windshield
    extrudeSide([
      [-2.26, 1.0], [-1.95, 1.18], [-1.45, 1.42], [-0.75, 1.6], [-0.15, 1.63], [0.35, 1.6], [0.85, 1.38], [1.25, 1.07], [0.3, 1.05], [-1.5, 1.03]
    ], 1.42, 0.07, M.glass, body);
    // Rear lip spoiler
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 1.6), M.paint);
    lip.position.set(-2.24, 1.03, 0); lip.rotation.z = 0.12; body.add(lip);
    // Black lower cladding, wheel arches, mirrors, door handles
    const clad = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.12, 1.94), M.black);
    clad.position.set(0, 0.34, 0); body.add(clad);
    [-1.445, 1.445].forEach((wx) => [-1, 1].forEach((sd) => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 8, 24, Math.PI), M.black);
      arch.position.set(wx, 0.37, sd * 0.965); body.add(arch);
    }));
    [-1, 1].forEach((sd) => {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.16), M.paint);
      mirror.position.set(1.1, 1.08, sd * 1.02); body.add(mirror);
      [0.45, -0.75].forEach((hx) => { const hdl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.01), M.black); hdl.position.set(hx, 0.93, sd * 0.965); body.add(hdl); });
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.55, 0.01), M.black); seam.position.set(-0.15, 0.68, sd * 0.962); body.add(seam);
    });
    // Light bars
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 1.55), M.head); head.position.set(2.31, 0.8, 0); body.add(head);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 1.6), M.tail); tail.position.set(-2.33, 0.9, 0); body.add(tail);
    // Wheels: tyre + five-spoke rim
    [-1.445, 1.445].forEach((wx) => [-1, 1].forEach((sd) => {
      const wg = new THREE.Group();
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.26, 32), M.tire);
      tyre.rotation.x = Math.PI / 2; wg.add(tyre);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.27, 32), M.rim);
      rim.rotation.x = Math.PI / 2; wg.add(rim);
      for (let k = 0; k < 5; k++) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.02), M.rim);
        sp.rotation.z = (k / 5) * Math.PI * 2; sp.position.set(Math.sin((k / 5) * Math.PI * 2) * -0.12, Math.cos((k / 5) * Math.PI * 2) * 0.12, sd * 0.14);
        wg.add(sp);
      }
      wg.position.set(wx, 0.37, sd * 0.84);
      wg.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      body.add(wg);
    }));
    body.rotation.y = -Math.PI / 2;
    g.add(body);
    g.position.set(x, 0, z); g.rotation.y = rotY || 0;
    root.add(g);
  }

  function solarOnRoof(h) {
    const R = h.roof, g = new THREE.Group();
    const pm = { rough: 0.15, metal: 0.7 };
    const panel = (px, pz, w, d) => {
      box(w, 0.05, d, "#c0c4c8", px, -0.01, pz, g, { metal: 0.8, rough: 0.3 });
      return box(w - 0.04, 0.05, d - 0.04, COL.solar, px, 0.005, pz, g, pm);
    };
    if (R.shape === "hip" && R.ridge === "x") {
      const width = Math.min(9, (R.RW + 2 * R.r) / 2 * 0.65);
      const cols = Math.max(2, Math.floor(width / 1.04));
      for (let c = 0; c < cols; c++) for (let r = 0; r < 2; r++) panel((c - (cols - 1) / 2) * 1.04, (r - 0.5) * 1.68, 1, 1.64);
      g.rotation.x = Math.atan2(R.rh, R.RD / 2);
      g.position.set(0, R.top + R.rh / 2 + 0.12, R.RD / 4);
    } else if (R.shape === "hip" || R.shape === "gable") {
      const len = Math.min(9, (R.shape === "hip" ? R.RD + 2 * R.r : R.RD * 1.4) / 2 * 0.7);
      const rows = Math.max(2, Math.floor(len / 1.04));
      for (let c = 0; c < 2; c++) for (let r = 0; r < rows; r++) panel((c - 0.5) * 1.68, (r - (rows - 1) / 2) * 1.04, 1.64, 1);
      g.rotation.z = -Math.atan2(R.rh, R.RW / 2);
      g.position.set(R.RW / 4, R.top + R.rh / 2 + 0.12, 0);
    } else {
      const cols = Math.max(2, Math.floor(h.w * 0.5 / 1.04));
      for (let c = 0; c < cols; c++) for (let r = 0; r < 2; r++) {
        const m = panel(0, 0, 1, 1.64);
        m.rotation.x = -0.35;
        m.position.set((c - (cols - 1) / 2) * 1.04, 0.45, r * 2 - 1);
        box(0.06, 0.4, 0.06, COL.frame, (c - (cols - 1) / 2) * 1.04, 0, r * 2 - 1 - 0.5, g);
      }
      g.position.set(h.w * 0.12, R.top + 0.3, -h.d * 0.15);
    }
    root.add(g);
  }

  // ------------------------------------------------------------------ plot
  function summerKitchen(s, h, kx, kz) {
    const type = s.kitchenType || "open", kw = 5, kd = 4, kh = 2.8;
    box(kw + 0.6, 0.12, kd + 0.6, COL.paving, kx, 0, kz);
    if (type === "closed") {
      box(kw, kh, 0.3, h.wallLook, kx, 0.12, kz - kd / 2 + 0.15);
      box(0.3, kh, kd, h.wallLook, kx + kw / 2 - 0.15, 0.12, kz);
      const gl = K().glassMat();
      [[kw - 0.3, 0.06, kx - 0.15, kz + kd / 2 - 0.05], [0.06, kd - 0.3, kx - kw / 2 + 0.05, kz]].forEach(([gw, gd, gx, gz]) => {
        const p = mesh(new THREE.BoxGeometry(gw, kh - 0.1, gd), gl);
        p.position.set(gx, 0.12 + (kh - 0.1) / 2, gz);
      });
      for (let k = 0; k <= 4; k++) box(0.08, kh, 0.1, COL.frame, kx - kw / 2 + 0.05 + k * (kw - 0.3) / 4, 0.12, kz + kd / 2 - 0.05);
      box(kw + 0.5, 0.25, kd + 0.5, COL.slab, kx, kh + 0.12, kz);
      box(kw - 0.9, 0.9, 0.65, "@travertine", kx - 0.2, 0.12, kz - kd / 2 + 0.62);
      box(1.8, 0.06, 0.9, COL.wood, kx - 0.5, 0.85, kz + 0.5);
      box(0.5, 1.2, 0.5, COL.stone, kx + kw / 2 - 1, kh + 0.35, kz - kd / 2 + 0.6);
      lampGlow(0.3, 0.12, 0.3, kx, kh - 0.2, kz, true);
    } else if (type === "tonir") {
      // Pergola with slatted roof, stone counter with a clay tonir and a long dining table.
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => box(0.2, kh, 0.2, COL.wood, kx + sx * (kw / 2 - 0.15), 0.12, kz + sz * (kd / 2 - 0.15)));
      [-1, 1].forEach((sz) => box(kw + 0.4, 0.22, 0.16, COL.wood, kx, kh + 0.12, kz + sz * (kd / 2 - 0.15)));
      for (let k = 0; k < 12; k++) box(0.08, 0.14, kd + 0.4, COL.wood, kx - kw / 2 + 0.2 + k * (kw - 0.4) / 11, kh + 0.34, kz);
      box(kw - 0.4, 0.95, 0.75, COL.stone, kx, 0.12, kz - kd / 2 + 0.55);
      cyl(0.55, 0.95, COL.clay, kx + kw / 2 - 0.9, 0.12, kz - kd / 2 + 0.55, root, { rough: 0.95 }, 18, 0.45);
      cyl(0.3, 0.02, "#2a1d14", kx + kw / 2 - 0.9, 1.07, kz - kd / 2 + 0.55, root, null, 16);
      box(3.2, 0.08, 1.0, COL.wood, kx - 0.3, 0.86, kz + 0.6);
      [-1.3, 0.7].forEach((lx) => box(0.08, 0.74, 0.8, COL.frame, kx + lx, 0.12, kz + 0.6));
      [-0.1, 1.3].forEach((dz) => box(3.0, 0.45, 0.32, COL.wood, kx - 0.3, 0.12, kz + dz));
    } else {
      box(kw, kh, 0.3, h.wallLook, kx, 0.12, kz - kd / 2 + 0.15);
      box(0.3, kh, kd, h.wallLook, kx + kw / 2 - 0.15, 0.12, kz);
      box(kw + 0.5, 0.2, kd + 0.5, COL.slab, kx, kh + 0.12, kz);
      box(kw - 0.8, 0.9, 0.7, "@travertine", kx - 0.2, 0.12, kz - kd / 2 + 0.65);
      box(1.1, 0.9, 0.8, COL.stone, kx + kw / 2 - 1, 0.12, kz - kd / 2 + 0.7);
      box(0.6, 1.4, 0.6, COL.stone, kx + kw / 2 - 1, kh + 0.3, kz - kd / 2 + 0.6);
      box(2, 0.06, 1, COL.wood, kx - 0.6, 0.85, kz + 0.6);
      [[-1.5, 0.25], [0.3, 0.25], [-1.5, 0.95], [0.3, 0.95]].forEach(([lx, lz]) => box(0.07, 0.73, 0.07, COL.frame, kx + lx, 0.12, kz + lz));
    }
  }

  function kidsZone(s, x, z) {
    box(7, 0.06, 7, "@rubber", x, 0, z);
    if (s.kidsPlayset) {
      const tx = x - 1.6, tz = z - 1.6;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(0.12, 2.6, 0.12, COL.wood, tx + a * 0.7, 0.06, tz + b * 0.7));
      box(1.6, 0.1, 1.6, COL.wood, tx, 1.3, tz);
      const r = mesh(new THREE.ConeGeometry(1.25, 0.9, 4), mat("#d9534f", { flat: true }));
      r.rotation.y = Math.PI / 4; r.position.set(tx, 3.1, tz);
      const slide = box(0.7, 0.06, 2.8, "#f2c14e", tx, 0, tz + 1.95, root, { rough: 0.4 });
      slide.rotation.x = 0.5; slide.position.y = 0.72;
      // Swing frame
      const sx = x + 1.6, sz = z - 1.4;
      [-1.4, 1.4].forEach((ox) => {
        const l1 = box(0.1, 2.5, 0.1, COL.wood, sx + ox, 0.06, sz - 0.45); l1.rotation.x = 0.18;
        const l2 = box(0.1, 2.5, 0.1, COL.wood, sx + ox, 0.06, sz + 0.45); l2.rotation.x = -0.18;
      });
      box(3, 0.12, 0.12, COL.wood, sx, 2.45, sz);
      [-0.6, 0.6].forEach((ox) => {
        [-0.22, 0.22].forEach((rx) => box(0.02, 1.9, 0.02, "#555", sx + ox + rx, 0.55, sz));
        box(0.55, 0.05, 0.25, "#4a7fbf", sx + ox, 0.5, sz);
      });
    }
    if (s.kidsSandbox) {
      const bx = x - 1.7, bz = z + 2;
      [[0, -0.95, 2, 0.12], [0, 0.95, 2, 0.12], [-0.95, 0, 0.12, 2], [0.95, 0, 0.12, 2]].forEach(([ox, oz, w, d]) => box(w, 0.3, d, COL.wood, bx + ox, 0.06, bz + oz));
      box(1.8, 0.2, 1.8, "@sand", bx, 0.06, bz);
    }
    if (s.kidsTrampoline) {
      const bx = x + 1.6, bz = z + 1.8;
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; box(0.06, 0.8, 0.06, "#2a2d31", bx + Math.cos(a) * 1.35, 0.06, bz + Math.sin(a) * 1.35); }
      cyl(1.5, 0.1, "#3f7fd0", bx, 0.85, bz, root, { rough: 0.5 }, 28);
      cyl(1.25, 0.11, "#1d1f22", bx, 0.85, bz, root, null, 28);
      const net = mesh(new THREE.CylinderGeometry(1.5, 1.5, 1.5, 28, 1, true), mat("#1d1f22", { opacity: 0.22, double: true }), root, false);
      net.position.set(bx, 1.7, bz);
    }
    if (s.kidsHouse) {
      const hx = x + 2.2, hz = z - 0.2;
      box(1.6, 1.4, 1.4, "#f3e6c8", hx, 0.06, hz);
      const rr = mesh(K().geoFromTris([[-1, 0, 0.85], [0, 0.8, 0.85], [0, 0.8, -0.85], [-1, 0, 0.85], [0, 0.8, -0.85], [-1, 0, -0.85],
        [1, 0, 0.85], [1, 0, -0.85], [0, 0.8, -0.85], [1, 0, 0.85], [0, 0.8, -0.85], [0, 0.8, 0.85]]), mat("#d9534f", { double: true, flat: true }));
      rr.position.set(hx, 1.46, hz); rr.rotation.y = Math.PI / 2;
      box(0.5, 0.9, 0.05, "#4a7fbf", hx - 0.3, 0.06, hz + 0.71);
      box(0.4, 0.4, 0.05, "#bfe3f5", hx + 0.4, 0.6, hz + 0.71);
    }
  }

  // Pool with shape options, tiled basin, moving water and underwater lights.
  function pool(s, hw, hd) {
    const [L, W] = (s.poolSize || "8x4").split("x").map(Number);
    const shape = s.poolShape || "rect";
    const px = Math.max(-hw + L / 2 + 1.5, hw - L / 2), pz = -(hd + 4.5 + (W + 3) / 2);
    const water = K().waterMat();
    const basin = (cx, cz, l, w) => {
      box(l + 3, 0.12, w + 3, COL.poolDeck, cx, 0, cz);
      box(l, 0.04, w, "@poolTile", cx, 0.1, cz, root, { rough: 0.3 });
      if (s.poolCover) {
        box(l, 0.05, w, "#56707e", cx, 0.13, cz, root, { rough: 0.5 });
        for (let k = 1; k < l * 2; k++) box(0.03, 0.02, w, "#3f5561", cx - l / 2 + k * 0.5, 0.18, cz);
      } else {
        const wm = mesh(new THREE.BoxGeometry(l, 0.04, w), water, root, false);
        wm.position.set(cx, 0.15, cz);
      }
    };
    basin(px, pz, L, W);
    if (shape === "lshape") basin(px - L / 2 + W / 2, pz - W - 0.6, W, W * 0.9 + 0.6);
    if (shape === "jacuzzi") {
      const jx = px + L / 2 + 2, jz = pz;
      cyl(1.5, 0.55, COL.poolDeck, jx, 0, jz, root, null, 28);
      cyl(1.2, 0.05, "@poolTile", jx, 0.5, jz, root, null, 28);
      if (!s.poolCover) { const jw = mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.04, 28), water, root, false); jw.position.set(jx, 0.58, jz); }
    }
    // Pump room behind the deck: filters, circulation pump and heater, with a door and a louvred vent.
    const ex = px - L / 2 + 1.4, ez = pz - (W + 3) / 2 - 1.4;
    box(2.6, 0.12, 2.2, COL.paving, ex, 0, ez);
    box(2.4, 2.2, 2.0, "@plaster", ex, 0.12, ez);
    box(2.7, 0.14, 2.3, COL.slab, ex, 2.32, ez);
    box(0.9, 2.0, 0.06, COL.door, ex - 0.5, 0.12, ez + 1.02);
    box(0.7, 0.4, 0.05, "#3a3d42", ex + 0.6, 1.4, ez + 1.02, root, { metal: 0.5 });
    for (let k = 0; k < 5; k++) box(0.66, 0.02, 0.06, "#2a2d31", ex + 0.6, 1.43 + k * 0.07, ez + 1.05);
    box(0.1, 0.1, 1.2, "#8b8f94", ex + 0.9, 0.05, ez + 1.6); // pipe towards the pool
    poolGlow = !!s.poolLight && !s.poolCover;
    if (poolGlow && nightLights.length < MAX_LIGHTS) {
      const l = new THREE.PointLight(0x46d6ff, 1.4, 10, 2);
      l.position.set(px, 0.6, pz); l.visible = night; root.add(l); nightLights.push(l);
    }
    [0.6, 2.8].forEach((o) => {
      box(0.75, 0.25, 1.9, COL.white, px - L / 2 + o, 0.12, pz + W / 2 + 1.1, root, { rough: 0.6 });
      const back = box(0.75, 0.05, 0.7, COL.white, px - L / 2 + o, 0.5, pz + W / 2 + 0.3, root, { rough: 0.6 });
      back.rotation.x = 0.7;
    });
    return { px, pz, L, W };
  }

  function waterFeatures(s, hw, hd, front) {
    const water = K().waterMat();
    if (s.fountain) {
      const fx = hw * 0.5 + 3, fz = hd + 5.5;
      cyl(1.5, 0.5, "@travertine", fx, 0, fz, root, null, 28);
      const wd = mesh(new THREE.CylinderGeometry(1.32, 1.32, 0.05, 28), water, root, false); wd.position.set(fx, 0.47, fz);
      cyl(0.16, 1.2, "@travertine", fx, 0.45, fz, root, null, 12);
      cyl(0.6, 0.15, "@travertine", fx, 1.6, fz, root, null, 20, 0.3);
      const jet = mesh(new THREE.ConeGeometry(0.55, 0.9, 16, 1, true), mat("#bfe7f7", { opacity: 0.45, double: true, rough: 0.05 }), root, false);
      jet.position.set(fx, 2.05, fz); jet.rotation.x = Math.PI;
      if (s.lighting) lampGlow(0.12, 0.05, 0.12, fx, 0.5, fz + 0.9, true, "#9fe3ff");
    }
    const px = hw + 7, pz = Math.min(hd + 4, front - 4.5);
    if (s.pond) {
      const pondM = mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.05, 32), water, root, false);
      pondM.scale.set(1.35, 1, 1); pondM.position.set(px, 0.06, pz);
      const bed = mesh(new THREE.CylinderGeometry(2.25, 2.25, 0.04, 32), mat("#2f4a3e"), root, false);
      bed.scale.set(1.35, 1, 1); bed.position.set(px, 0.02, pz);
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; K().model(k % 3 ? "stone_01" : "boulder_01", root, { x: px + Math.cos(a) * 3.1, z: pz + Math.sin(a) * 2.35, ry: rand() * 6.28, s: k % 3 ? 4 + rand() * 3 : 0.3 + rand() * 0.15, fallback: (g) => ball(0.35, "#8d8b86", 0, 0.12, 0, g, { rough: 0.95 }, 0) }); }
      for (let k = 0; k < 3; k++) cyl(0.35, 0.02, "#4f8d3a", px - 1 + k * 0.9, 0.09, pz + (k % 2 ? 0.5 : -0.4), root, null, 10);
    }
    if (s.waterfall) {
      const wx = px, wz = pz - (s.pond ? 2.4 : 0);
      if (!s.pond) { const b = mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.05, 24), water, root, false); b.position.set(wx, 0.06, wz + 1.1); }
      [[0, 0, 1.6, 0.9, 1.2], [0.1, 0.9, 1.2, 0.7, 0.9], [-0.1, 1.6, 0.9, 0.5, 0.7]].forEach(([ox, y, w, h, d]) => box(w, h, d, COL.stone, wx + ox, y, wz - 0.2));
      const sheet = mesh(new THREE.PlaneGeometry(0.6, 2.1), water, root, false);
      sheet.position.set(wx, 1.05, wz + 0.42); sheet.rotation.x = -0.12;
    }
  }

  function landscape(s, b, hw, hd, dx, dw) {
    const { left, right, front, back } = b;
    const style = s.landscapeStyle || "armenian";
    if (style === "armenian") {
      // Fruit orchard along the back fence and a grape arch over the entrance path.
      const fruits = ["#f39c34", "#c0392b"];
      for (let x = -left + 3; x < right - 2; x += 4.2) if (!(s.kids && x > hw + 3 && x < hw + 12)) tree(x, -back + 2.4, 0.9, fruits[Math.floor(rand() * 2)]);
      const z1 = hd + 2.6, z2 = Math.min(front - 1.5, hd + 8);
      for (let z = z1; z <= z2; z += 1.8) [-1.2, 1.2].forEach((x) => box(0.12, 2.5, 0.12, COL.wood, x, 0, z));
      for (let z = z1; z <= z2; z += 0.6) box(2.7, 0.08, 0.08, COL.wood, 0, 2.5, z);
      canopy("broad", 0, 2.75, (z1 + z2) / 2, 1.6, 0.35, (z2 - z1) / 2 + 0.4, Math.round((z2 - z1) * 14), 0.8); for (let z = z1; z <= z2; z += 0.9) ball(0.1, "#4a2350", (rand() - 0.5) * 2, 2.35, z, root, {}, 1);
      tree(right - 3, front - 4, 1, fruits[1]); tree(-left + 1.5, front - 6, 0.9, fruits[0]);
      flowers(2.4, 5.6, front - 2.2, ["#e35d6a", "#f2c14e", "#ffffff"]);
    } else if (style === "modern") {
      box(Math.max(1, hw - 2.4), 0.06, 1.2, COL.gravel, (hw + 2.4) / 2, 0, hd + 1.1);
      box(Math.max(1, hw - 2.4), 0.06, 1.2, COL.gravel, -(hw + 2.4) / 2, 0, hd + 1.1);
      if (hw > 3.4) [1, -1].forEach((sd) => K().model("grass_medium_01", root, { x: sd * (hw + 2.4) / 2, z: hd + 1.1, s: Math.min(1.2, (hw - 2.4) / 5.6 * 1.1) }));

      [[right - 3, front - 4], [right - 3, -back + 4], [-left + 3, -back + 4]].forEach(([x, z]) => multiStem(x, z));
      box(5, 0.06, 2.4, COL.gravel, right - 4.5, 0, 0);
      K().model("stone_fire_pit", root, { x: right - 4.5, y: 0.19, z: 0 });
      K().model("grass_medium_01", root, { x: right - 4.5, z: -1.0, s: 0.75 });
      [-2.6, 2.6].forEach((x) => K().model("planter_box_01", root, { x, z: hd + 2.3 }));
    } else if (style === "english") {
      [[-left + 3, -back + 3, 1.2], [right - 3, -back + 3, 1.1], [right - 3, front - 4, 1], [-left + 1.5, front - 6, 0.9], [right - 6, -back + 8, 0.9]].forEach(([x, z, sc]) => tree(x, z, sc));
      const colors = ["#e35d6a", "#f2c14e", "#b07ad6", "#f08a4b", "#ffffff", "#e889b5"];
      box(Math.max(1, hw - 2.4), 0.12, 1.1, "#5a4232", (hw + 2.4) / 2, 0, hd + 1.1);
      box(Math.max(1, hw - 2.4), 0.12, 1.1, "#5a4232", -(hw + 2.4) / 2, 0, hd + 1.1);
      flowers(2.5, hw - 0.6, hd + 1.1, colors, 0.3); flowers(-hw + 0.6, -2.5, hd + 1.1, colors, 0.3);
      flowers(-left + 2, right - 2, front - 1, colors, 0.45);
      [-2.1, 2.1].forEach((x) => bush(x, hd + 2.2, 0.55, "#2f6b33"));
      for (let z = hd + 3; z < front - 1; z += 2.4) [-1.5, 1.5].forEach((x) => bush(x, z, 0.38, "#2f6b33"));
    } else {
      // Mediterranean: cypress rows, lavender, olives, gravel edging.
      for (let x = -left + 2; x < right - 1; x += 2.4) if (!(s.kids && x > hw + 3 && x < hw + 12)) cypress(x, -back + 1, 0.95 + rand() * 0.15);
      for (let z = -back + 4; z < front - 2; z += 2.6) cypress(right - 1, z, 0.9);
      [[right - 4, front - 4.5], [-left + 3, front - 6], [right - 6, -back + 7]].forEach(([x, z]) => olive(x, z));
      for (let z = hd + 2.2; z < front - 1; z += 0.55) [-1.25, 1.25].forEach((x) => bush(x, z, 0.28, "#8a6fc0"));
      box(1.2, 0.06, front - hd - 2, COL.gravel, -2.1, 0, (front + hd + 2) / 2);
      box(1.2, 0.06, front - hd - 2, COL.gravel, 2.1, 0, (front + hd + 2) / 2);
    }
    for (let x = -hw + 1; x < hw - 0.5; x += 1.6) if (Math.abs(x) > 2.4 && style !== "modern" && style !== "english") bush(x, hd + 1.1, 0.5);
  }

  // Fence of the chosen type along one straight run (a → b).
  function fenceRun(type, x1, z1, x2, z2) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.2) return;
    const ang = Math.atan2(-(z2 - z1), x2 - x1);
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const run = new THREE.Group();
    run.position.set(cx, 0, cz); run.rotation.y = ang;
    root.add(run);
    const fh = 1.9;
    if (type === "stone") {
      box(len, fh, 0.35, "@tuff", 0, 0, 0, run);
      box(len + 0.1, 0.08, 0.45, COL.sill, 0, fh, 0, run);
    } else if (type === "stoneMetal") {
      box(len, 0.55, 0.32, "@basalt", 0, 0, 0, run);
      const pillars = [], bars = [];
      for (let x = -len / 2; x <= len / 2 + 0.01; x += 3) pillars.push([x, 0, 0]);
      for (let x = -len / 2 + 0.15; x < len / 2; x += 0.16) bars.push([x, 0.55, 0]);
      K().instBoxes(pillars, 0.5, fh + 0.15, 0.5, "@basalt", run);
      K().instBoxes(bars, 0.04, fh - 0.6, 0.04, COL.metal, run, { metal: 0.6, rough: 0.4 });
      box(len, 0.05, 0.06, COL.metal, 0, fh - 0.1, 0, run, { metal: 0.6, rough: 0.4 });
    } else if (type === "picket") {
      const slats = [];
      for (let x = -len / 2 + 0.06; x < len / 2; x += 0.15) slats.push([x, 0.1, 0]);
      K().instBoxes(slats, 0.1, fh - 0.15, 0.03, "#6b4f3a", run, { metal: 0.3, rough: 0.5 });
      [0.45, fh - 0.4].forEach((y) => box(len, 0.05, 0.05, COL.metal, 0, y, -0.04, run));
    } else if (type === "profile") {
      box(len, fh, 0.05, "@profileSheet", 0, 0.05, 0, run);
    } else {
      box(len, fh, 0.1, "@fenceWood", 0, 0, 0, run);
    }
    if (type !== "stoneMetal" && type !== "stone") {
      const posts = [];
      for (let x = -len / 2; x <= len / 2 + 0.01; x += 3) posts.push([x, 0, 0]);
      K().instBoxes(posts, 0.14, fh + 0.1, 0.14, COL.fencePost, run);
    }
  }

  function buildPlot(s, h) {
    const hw = h.w / 2, hd = h.d / 2;
    const garage = s.garage || "none";
    const garageW = { none: 0, carport: 6, g1: 4.4, g2: 7.2, g3: 10.2, under: 0 }[garage];
    let left = hw + 14.5, right = hw + 12, front = hd + 12, back = hd + 18;
    // The plot grows with the client's plot area; the layout above is the minimum it needs.
    const need = (left + right) * (front + back), want = Math.max(150, +s.plotArea || 800);
    if (want > need) { const k = Math.min(3, Math.sqrt(want / need)); left *= k; right *= k; front *= k; back *= k; }
    const bounds = { left, right, front, back };

    const lawnLook = s.landscape ? COL.grassOn : COL.grassOff;
    const lawn = mesh(skin(new THREE.PlaneGeometry(left + right, front + back), lawnLook), mat(lawnLook), root, false);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set((right - left) / 2, 0, (front - back) / 2);

    // Driveway: to the side garage, or straight to the basement garage door.
    const under = h.underGarage;
    const dw = under ? 3.6 : Math.max(3.6, garageW || 3.6);
    const dx = under ? -hw + 2.2 : -(hw + 1.5 + dw / 2);
    const driveFrom = under || garageW ? hd : hd - 4;
    box(dw, 0.04, front - driveFrom, COL.drive, dx, 0, (driveFrom + front) / 2);
    const pathX = under ? 0.6 : 0;
    for (let z = hd + (under ? 1.6 + Math.ceil((h.base - 0.2) / 0.18) * 0.32 : 1.9); z < front - 0.4; z += 1.05) box(1.7, 0.05, 0.6, COL.paving, pathX, 0, z);
    if (under) car(dx, hd + 3.4, 0);

    if (garage === "carport") {
      const gd = 6.5, gz = hd - gd / 2;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => box(0.22, 2.7, 0.22, COL.slab, dx + sx * (garageW / 2 - 0.2), 0, gz + sz * (gd / 2 - 0.2)));
      box(garageW + 0.4, 0.2, gd + 0.4, COL.wood, dx, 2.7, gz);
      car(dx, gz, 0);
    } else if (garageW) {
      const gd = 6.5, gh = 3, gz = hd - gd / 2;
      box(garageW, gh, gd, h.wallLook, dx, 0, gz);
      box(garageW + 0.3, 0.25, gd + 0.3, COL.slab, dx, gh, gz);
      const n = { g1: 1, g2: 2, g3: 3 }[garage];
      const doorW = Math.min(2.7, (garageW - 0.6 * (n + 1)) / n);
      for (let k = 0; k < n; k++) {
        const x = dx - garageW / 2 + (garageW / n) * (k + 0.5);
        box(doorW + 0.16, 2.38, 0.06, COL.frame, x, 0, hd + 0.02);
        box(doorW, 2.3, 0.08, "#6b7178", x, 0, hd + 0.04, root, { rough: 0.4, metal: 0.5 });
        for (let l = 1; l < 6; l++) box(doorW, 0.025, 0.1, "#50555b", x, l * 0.38, hd + 0.05);
      }
      car(dx - (n > 1 ? garageW / 4 : 0), hd + 3.4, 0);
    }

    let terraceInfo = null;
    if (s.terrace) {
      const tw = Math.min(h.w * 0.6, 9), td = 3.6, tx = -hw + tw / 2, tz = -hd - td / 2;
      box(tw, 0.3, td, COL.deck, tx, 0, tz);
      box(tw + 0.3, 0.16, td + 0.3, COL.slab, tx, h.base + 2.75, tz);
      [-1, 1].forEach((sx) => box(0.24, h.base + 2.45, 0.24, COL.wood, tx + sx * (tw / 2 - 0.15), 0.3, tz - td / 2 + 0.15));
      K().model("outdoor_table_chair_set_01", root, { x: tx, y: 0.3, z: tz, fallback: (g) => box(1.8, 0.05, 0.9, COL.wood, 0, 0.72, 0, g) });
      terraceInfo = { tx, tz, tw, td, y: h.base + 2.6 };
    }

    poolGlow = false;
    if (s.pool && s.poolPlace !== "indoor") pool(s, hw, hd);
    if (s.water) waterFeatures(s, hw, hd, front);

    const kx = hw + 5, kz = Math.max(-hd + 2.5, hd * 0.15);
    if (s.kitchen) summerKitchen(s, h, kx, kz);

    if (s.gazebo) {
      const gx = -(hw + 6), gz = -(hd + 11), gs = 3.6;
      box(gs + 0.6, 0.15, gs + 0.6, COL.deck, gx, 0, gz);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => box(0.18, 2.5, 0.18, COL.wood, gx + sx * gs / 2, 0.15, gz + sz * gs / 2));
      const roofLook = COL.roof[s.roofMaterial] || COL.roof.metal;
      const r = mesh(skin(new THREE.ConeGeometry(gs * 0.85, 1.4, 4), roofLook), mat(roofLook, { flat: true }));
      r.rotation.y = Math.PI / 4; r.position.set(gx, 3.35, gz);
      cyl(0.7, 0.75, COL.wood, gx, 0.15, gz, root, null, 16);
      if (s.lighting) lampGlow(0.25, 0.15, 0.25, gx, 2.3, gz, true);
    }

    if (s.sauna) {
      const sx = -(hw + 7.5), sz = -(hd + 4);
      box(3.2, 2.5, 3, "@wood#c99a74", sx, 0, sz);
      const rr = mesh(K().geoFromTris([
        [-1.9, 0, 1.8], [0, 1.1, 1.8], [0, 1.1, -1.8], [-1.9, 0, 1.8], [0, 1.1, -1.8], [-1.9, 0, -1.8],
        [1.9, 0, 1.8], [1.9, 0, -1.8], [0, 1.1, -1.8], [1.9, 0, 1.8], [0, 1.1, -1.8], [0, 1.1, 1.8]
      ]), mat(COL.slab, { double: true, flat: true }));
      rr.position.set(sx, 2.5, sz);
      box(0.9, 2, 0.08, COL.door, sx, 0, sz + 1.53);
      box(0.4, 1.2, 0.4, COL.stone, sx + 0.9, 2.6, sz - 0.6);
    }

    if (s.kids) kidsZone(s, hw + 7.5, -hd - 10);

    if (s.ac) K().model("exterior_aircon_unit", root, { x: hw + 0.3, y: 0.32, z: -hd + 2.2, ry: -Math.PI / 2, fallback: (g) => box(0.9, 0.65, 0.4, "#e3e4e2", 0, 0, 0, g, { rough: 0.5 }) });
    if ((s.heating || []).includes("heatpump")) box(1.2, 1.1, 0.5, "#cfd2d4", hw * 0.5, 0, -hd - 0.45, root, { rough: 0.5 });
    // Basement light wells (also for a pool under the house)
    if ((s.basement || (s.pool && s.poolPlace === "indoor")) && !under) [-1, 1].forEach((sx) => box(1.3, 0.35, 0.7, COL.frame, sx * hw * 0.55, 0, hd + 0.45));
    if (s.pool && s.poolPlace === "indoor") [-1, 1].forEach((sx) => box(1.6, 0.35, 0.7, COL.frame, sx * hw * 0.5, 0, -hd - 0.45));
    // Ventilation: fresh-air intake and exhaust grilles on the side wall
    if (s.vent) [0, 1].forEach((k) => box(0.06, 0.32, 0.32, "#c9ccd0", -hw - 0.04, h.base + 2.2, -hd * 0.3 + k * 0.9, root, { metal: 0.6, rough: 0.4 }));

    const heat = s.heating || [];
    if (heat.includes("fireplace") || heat.includes("gas")) {
      const R = h.roof;
      const cx = R.shape === "gable" ? -h.w * 0.2 : h.w * 0.22;
      const yTop = R.shape === "hip" || R.shape === "gable" ? R.top + R.rh * 0.85 + 0.6 : R.top + 1.3;
      box(0.75, yTop - R.top, 0.75, COL.stone, cx, R.top, -h.d * 0.18);
      box(0.9, 0.1, 0.9, COL.slab, cx, yTop, -h.d * 0.18);
    }

    if (s.solar) solarOnRoof(h);

    if (s.ev) {
      box(0.28, 1.3, 0.22, COL.white, dx + dw / 2 + 0.5, 0, hd + 2, root, { rough: 0.4 });
      box(0.2, 0.08, 0.24, "#33d17a", dx + dw / 2 + 0.5, 1.05, hd + 2, root, { emissive: "#33d17a", ei: 1.2 });
    }
    if (s.cctv) [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => K().model("security_camera_01", root, { x: sx * (hw + 0.05), y: h.top - 0.7, z: sz * (hd + 0.05), ry: Math.atan2(sx, sz), fallback: (g) => box(0.18, 0.18, 0.4, COL.white, 0, 0, 0, g, { rough: 0.4 }) }));
    if (s.alarm) box(0.3, 0.3, 0.12, "#d83a3a", 1.2, h.base + 2.3, hd + 0.08, root, { emissive: "#d83a3a", ei: 0.4 });

    if (s.landscape) landscape(s, bounds, hw, hd, dx, dw);
    else { bush(-hw + 1, hd + 1.2, 0.45); bush(hw - 1, hd + 1.2, 0.45); }

    // Garden lighting: each kind is visible by day and really lights the garden in Night mode.
    if (s.lighting) {
      if (s.lightPath) {
        let k = 0;
        for (let z = hd + 2.4; z < front - 1; z += 2.6, k++) [-1.4, 1.4].forEach((x, i) => {
          cyl(0.07, 0.75, COL.frame, pathX + x, 0, z, root, null, 8);
          lampGlow(0.18, 0.12, 0.18, pathX + x, 0.75, z, i === 0 && k % 2 === 0);
        });
        for (let z = hd + 3; z < front - 1; z += 4) { cyl(0.07, 0.75, COL.frame, dx + dw / 2 + 0.35, 0, z, root, null, 8); lampGlow(0.18, 0.12, 0.18, dx + dw / 2 + 0.35, 0.75, z, false); }
      }
      if (s.lightFacade) {
        [-hw + 0.8, -0.95, 0.95, hw - 0.8].forEach((x, i) => lampGlow(0.14, 0.3, 0.1, x, h.base + 2.2, hd + 0.08, i === 0 || i === 3));
        [-hw + 0.8, hw - 0.8].forEach((x) => lampGlow(0.1, 0.3, 0.14, x, h.base + 2.2, -hd - 0.08, false));
      }
      if (s.lightTrees) {
        // A ground uplight at every tree (broad-leaf trees first), each really lighting its crown at night.
        const spots = treeSpots.filter((t) => !t.cyp).concat(treeSpots.filter((t) => t.cyp));
        spots.slice(0, 14).forEach((t) => {
          box(0.24, 0.07, 0.24, COL.frame, t.x + 0.7, 0, t.z + 0.7, root, { metal: 0.4, rough: 0.4 });
          box(0.16, 0.02, 0.16, "#fff3d6", t.x + 0.7, 0.07, t.z + 0.7, root, { emissive: "#fff3d6", ei: 0.3, glow: 3 });
          if (nightLights.length < MAX_LIGHTS) {
            const l = new THREE.PointLight(0xffefd0, 2.4, t.top + 3, 2);
            l.position.set(t.x + 0.6, t.top * 0.45, t.z + 0.6);
            l.visible = night; root.add(l); nightLights.push(l);
          }
        });
      }
      if (s.lightGarland) {
        // String lights: over the terrace if there is one, otherwise across the back yard.
        const t = terraceInfo || { tx: 0, tz: -hd - 4, tw: Math.min(h.w, 10), td: 0.1, y: 2.6 };
        if (!terraceInfo) [-1, 1].forEach((sx) => cyl(0.06, 2.8, COL.frame, t.tx + sx * t.tw / 2, 0, t.tz, root, null, 6));
        for (let k = 0; k <= 16; k++) {
          const f = k / 16, x = t.tx - t.tw / 2 + f * t.tw;
          const sag = Math.sin(f * Math.PI) * 0.35;
          ball(0.06, "#ffe9b0", x, t.y - sag, t.tz + (terraceInfo ? t.td / 2 - 0.2 : 0), root, { emissive: "#ffe9b0", ei: 0.3, glow: 3 }, 0);
        }
        if (nightLights.length < MAX_LIGHTS) { const l = new THREE.PointLight(0xffe2a8, 1, 8, 2); l.position.set(t.tx, t.y - 0.5, t.tz); l.visible = night; root.add(l); nightLights.push(l); }
      }
    }

    if (s.irrigation) {
      [[-hw - 4, front - 5], [hw + 4, front - 5], [hw + 3, -hd - 2], [-hw - 3, -hd - 6], [0.0 + 3, front - 3], [hw + 8, 0]].forEach(([x, z]) => {
        cyl(0.07, 0.16, COL.frame, x, 0, z, root, null, 8);
        cyl(0.09, 0.04, "#3f8fd6", x, 0.16, z, root, { emissive: "#3f8fd6", ei: 0.4 }, 8);
      });
    }

    if (s.fence) {
      const type = s.fenceType || "wood";
      const gaps = [[dx - dw / 2 - 0.2, dx + dw / 2 + 0.2], [pathX - 1.2, pathX + 1.2]].sort((p, q) => p[0] - q[0]);
      let a = -left;
      gaps.forEach(([g1, g2]) => { if (g1 > a) fenceRun(type, a, front, g1, front); a = Math.max(a, g2); });
      if (right > a) fenceRun(type, a, front, right, front);
      fenceRun(type, -left, -back, right, -back);
      fenceRun(type, -left, -back, -left, front);
      fenceRun(type, right, -back, right, front);
      box(dw + 0.3, 1.8, 0.08, COL.gate, dx, 0.05, front + 0.25, root, { metal: 0.5, rough: 0.4 });
      box(2.3, 1.8, 0.08, COL.gate, pathX, 0.05, front + 0.25, root, { metal: 0.5, rough: 0.4 });
      if (type === "stone" || type === "stoneMetal") [dx - dw / 2 - 0.4, dx + dw / 2 + 0.4, pathX - 1.4, pathX + 1.4].forEach((x) => box(0.6, 2.2, 0.6, type === "stone" ? "@tuff" : "@basalt", x, 0, front));
      if (s.lighting && s.lightPath) [pathX - 1.4, pathX + 1.4].forEach((x) => lampGlow(0.2, 0.2, 0.2, x, 2.2, front, false));
    }

    return bounds;
  }

  // ------------------------------------------------------------------ update
  function update(s, catalog) {
    if (!root) return;
    const keys = ["service", "project", "area", "floors", "roofShape", "roofMaterial", "facade", "windows", "heating", "ac", "basement",
      "pool", "poolShape", "poolSize", "poolCover", "poolLight", "water", "fountain", "pond", "waterfall", "garage", "kitchen", "kitchenType",
      "gazebo", "sauna", "terrace", "kids", "kidsPlayset", "kidsSandbox", "kidsTrampoline", "kidsHouse", "fence", "fenceType",
      "landscape", "landscapeStyle", "irrigation", "lighting", "lightPath", "lightFacade", "lightTrees", "lightGarland", "solar", "cctv", "alarm", "ev",
      "plotArea", "poolPlace", "vent"];
    const key = JSON.stringify(keys.map((k) => s[k]));
    if (key === lastKey) return;
    lastKey = key;

    seed = 42;
    clear();
    const h = buildHouse(s, catalog);
    buildPlot(s, h);
    applyNight();

    const pkey = s.project + "|" + s.floors + "|" + Math.round((+s.area || 0) / 40);
    if (pkey !== lastProject) {
      lastProject = pkey;
      const size = Math.max(h.w, h.d);
      const dist = size * 2 + 24;
      const dir = camera.position.clone().sub(controls.target).normalize();
      controls.target.set(0, h.top * 0.45, 0);
      camera.position.copy(controls.target).add(dir.multiplyScalar(dist));
      camera.position.y = Math.max(camera.position.y, 10 + h.top);
    }
  }

  function setNight(v) { night = !!v; applyNight(); }
  function setActive(v) { active = !!v; }

  SAH.House3D = { init, update, setNight, setActive, isNight: () => night, get debug() { return { camera, controls, scene }; } };
})();
