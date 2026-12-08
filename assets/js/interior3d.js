// Procedural interior 3D. Two views:
//  • "eye"  — standing inside the room at eye height (ceiling, downlights, curtains visible);
//  • "top"  — dollhouse view from above with the walls facing the camera hidden.
// Rooms: living room + kitchen (+ staircase for 2 floors / attic), bedroom, bathroom.
// Reacts to: flooring, walls, kitchen style, staircase type & material, bathroom style,
// finishing level (standard / comfort / premium), panoramic windows and a fireplace.
// Realism tricks: photo PBR textures, soft contact shadows in corners (fake ambient occlusion),
// window light through the ceiling-shadowed room, warm lamp lights, rounded soft furniture.
(function () {
  window.SAH = window.SAH || {};
  const K = () => SAH.Kit;

  let renderer, scene, camera, controls, root, el, hemi, fill;
  let walls = [], ceiling = [], lastKey = "", active = false, resumeTimer = null;
  let view = "eye", dims = { W: 10, D: 7.5 }, roomName = "living";
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  const box = (w, h, d, look, x, y, z, parent, o) => K().box(w, h, d, look, x, y, z, parent || root, o);
  const cyl = (r, h, look, x, y, z, parent, o, seg, r2) => K().cyl(r, h, look, x, y, z, parent || root, o, seg, r2);
  const ball = (r, look, x, y, z, parent, o, det) => K().sphere(r, look, x, y, z, parent || root, o, det);
  const mat = (look, o) => K().mat(look, o);

  const FLOOR = { parquet: "@parquet", laminate: "@laminate", porcelain: "@porcelain", marble: "@marble" };
  const WALL = { paintWhite: "#ecebe6", paintGreige: "#dcd3c6", paintSage: "#c8d0bc", microcement: "@microcement", woodPanel: "@woodPanel" }; // matte paint is uniform in real rooms
  const FRONTS = { light: "#f1efea", dark: "#3a3d42", oak: "@wood" };
  const H = 3.0, T = 0.16;

  // Rounded box (soft furniture). Falls back to a plain box if the helper script is missing.
  function rbox(w, h, d, r, look, x, y, z, parent, o) {
    if (!THREE.RoundedBoxGeometry) return box(w, h, d, look, x, y, z, parent, o);
    const geo = K().skin(new THREE.RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2)), look);
    const me = K().mesh(geo, mat(look, o), parent || root);
    me.position.set(x || 0, (y || 0) + h / 2, z || 0);
    return me;
  }

  // ---------------------------------------------------------------- init
  function init(container) {
    if (!window.THREE || !THREE.OrbitControls || !SAH.Kit) return false;
    el = container;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { return false; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.physicallyCorrectLights = false;
    el.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    if (SAH.Tex) {
      const sky = new THREE.CanvasTexture(SAH.Tex.sky());
      sky.mapping = THREE.EquirectangularReflectionMapping; sky.encoding = THREE.sRGBEncoding;
      scene.background = sky;
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromEquirectangular(sky).texture;
      pm.dispose();
    }
    hemi = new THREE.HemisphereLight(0xf6f2ea, 0x9a8f80, 0.55);
    scene.add(hemi);
    fill = new THREE.AmbientLight(0xfff4e6, 0.0);
    scene.add(fill);
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.25);
    sun.position.set(7, 9, 11); // low enough to throw window patches across the floor
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
    scene.add(sun);
    K().loadHDR(renderer, "kloofendal_48d_partly_cloudy_puresky", (r) => { if (r) { scene.background = r.background; scene.environment = r.env; } });

    camera = new THREE.PerspectiveCamera(60, 1, 0.05, 200);
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
    controls.autoRotate = true;
    controls.addEventListener("start", () => { controls.autoRotate = false; clearTimeout(resumeTimer); });
    controls.addEventListener("end", () => { clearTimeout(resumeTimer); resumeTimer = setTimeout(() => (controls.autoRotate = true), 9000); });

    root = new THREE.Group();
    scene.add(root);

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    if (window.ResizeObserver) new ResizeObserver(resize).observe(el);
    window.addEventListener("resize", resize);
    resize();

    const v = new THREE.Vector3();
    (function tick() {
      requestAnimationFrame(tick);
      if (!active) return;
      controls.update();
      if (view === "top") {
        // Dollhouse: hide the walls between the camera and the room (with hysteresis, no blinking).
        v.copy(camera.position).sub(controls.target);
        const len = Math.hypot(v.x, v.z) || 1;
        walls.forEach((w) => {
          const dot = (w.nx * v.x + w.nz * v.z) / len;
          if (w.group.visible && dot > 0.35) w.group.visible = false;
          else if (!w.group.visible && dot < 0.15) w.group.visible = true;
        });
      }
      renderer.render(scene, camera);
    })();
    return true;
  }

  // Camera + controls for the current view and room size.
  function frame() {
    const { W, D } = dims;
    const eye = view === "eye";
    ceiling.forEach((c) => (c.visible = eye));
    walls.forEach((w) => (w.group.visible = true));
    hemi.intensity = eye ? 0.62 : 0.55;
    fill.intensity = eye ? 0.14 : 0;
    renderer.toneMappingExposure = eye ? 1.08 : 1.1;
    camera.fov = eye ? 62 : 42;
    camera.updateProjectionMatrix();
    if (eye) {
      const r = Math.min(W, D) * 0.46;
      controls.target.set(0, 1.35, 0);
      controls.minDistance = 0.5; controls.maxDistance = r;
      controls.minPolarAngle = 1.3; controls.maxPolarAngle = 1.78;
      controls.autoRotateSpeed = 0.35;
      camera.position.set(r * 0.62, 1.6, r * 0.78);
    } else {
      const dist = roomName === "living" || roomName === "pool" ? 16 : roomName === "bedroom" ? 10 : 8;
      controls.target.set(0, 0.9, 0);
      controls.minDistance = 5; controls.maxDistance = 22;
      controls.minPolarAngle = 0.25; controls.maxPolarAngle = 1.2;
      controls.autoRotateSpeed = 0.5;
      camera.position.set(dist * 0.62, dist * 0.62, dist * 0.72);
    }
    controls.update();
  }

  function clear() {
    root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    while (root.children.length) root.remove(root.children[0]);
    walls = []; ceiling = [];
  }

  // ---------------------------------------------------------------- soft shadows (fake ambient occlusion)
  let aoTex = null;
  function aoMaterial() {
    if (!aoTex) {
      const c = document.createElement("canvas"); c.width = 4; c.height = 128;
      const ctx = c.getContext("2d"), g = ctx.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, "rgba(0,0,0,0.42)"); g.addColorStop(0.35, "rgba(0,0,0,0.14)"); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 128);
      aoTex = new THREE.CanvasTexture(c);
    }
    return new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  }
  // Strip along a wall edge: dark at the wall, fading into the room. o = { x, y, z, len, size, rx, ry, rz }
  function aoStrip(o, inCeiling) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(o.len, o.size), aoMaterial());
    m.position.set(o.x, o.y, o.z); m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0, "YXZ");
    m.renderOrder = 2;
    root.add(m);
    if (inCeiling) ceiling.push(m);
    return m;
  }
  function roomAO(W, D) {
    const s = 0.55, e = 0.004;
    // Floor along each wall (texture dark edge at v=1 → top of the plane, which we point at the wall)
    aoStrip({ x: 0, y: e, z: -D / 2 + s / 2, len: W, size: s, rx: -Math.PI / 2, ry: 0 });
    aoStrip({ x: 0, y: e, z: D / 2 - s / 2, len: W, size: s, rx: -Math.PI / 2, ry: Math.PI });
    aoStrip({ x: -W / 2 + s / 2, y: e, z: 0, len: D, size: s, rx: -Math.PI / 2, ry: Math.PI / 2 });
    aoStrip({ x: W / 2 - s / 2, y: e, z: 0, len: D, size: s, rx: -Math.PI / 2, ry: -Math.PI / 2 });
    // Ceiling edges (only seen from inside)
    aoStrip({ x: 0, y: H - e, z: -D / 2 + s / 2, len: W, size: s, rx: Math.PI / 2, ry: Math.PI }, true);
    aoStrip({ x: 0, y: H - e, z: D / 2 - s / 2, len: W, size: s, rx: Math.PI / 2, ry: 0 }, true);
    aoStrip({ x: -W / 2 + s / 2, y: H - e, z: 0, len: D, size: s, rx: Math.PI / 2, ry: -Math.PI / 2 }, true);
    aoStrip({ x: W / 2 - s / 2, y: H - e, z: 0, len: D, size: s, rx: Math.PI / 2, ry: Math.PI / 2 }, true);
    // Vertical room corners: on each wall, a strip that darkens towards the corner.
    const cs = 0.35, up = new THREE.Vector3(0, 1, 0);
    const wallsIn = [
      { n: [0, 0, 1], at: [0, -D / 2], along: [1, 0, 0], half: W / 2 },   // back wall
      { n: [0, 0, -1], at: [0, D / 2], along: [1, 0, 0], half: W / 2 },   // front wall
      { n: [1, 0, 0], at: [-W / 2, 0], along: [0, 0, 1], half: D / 2 },   // left wall
      { n: [-1, 0, 0], at: [W / 2, 0], along: [0, 0, 1], half: D / 2 }    // right wall
    ];
    wallsIn.forEach((w) => [-1, 1].forEach((sd) => {
      const n = new THREE.Vector3(...w.n), c = new THREE.Vector3(...w.along).multiplyScalar(sd);
      let x = up.clone();
      if (new THREE.Vector3().crossVectors(x, c).dot(n) < 0) x.negate();
      const m = new THREE.Mesh(new THREE.PlaneGeometry(H, cs), aoMaterial());
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, c, n));
      const base = new THREE.Vector3(w.at[0], H / 2, w.at[1]);
      m.position.copy(base).add(c.clone().multiplyScalar(w.half - cs / 2)).add(n.clone().multiplyScalar(e));
      m.renderOrder = 2;
      root.add(m);
    }));
  }

  // ---------------------------------------------------------------- walls, windows, curtains
  function curtain(g, x, wPanel, hPanel, color) {
    const geo = new THREE.PlaneGeometry(wPanel, hPanel, 28, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / wPanel) * Math.PI * 9) * 0.045);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat(color || "#ece6db", { double: true, rough: 1 }));
    m.position.set(x, H - 0.12 - hPanel / 2, -T / 2 - 0.13);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  }
  // Door in a wall opening (local wall coords, room side = -z).
  // d.door: "wood" — closed wooden door with lining, casing and lever handle;
  //         "glass" — two-panel glass sliding door (terrace); "open" — bare opening (shell build).
  function doorIn(g, d) {
    const dh = d.h, dw = d.w, u = d.u, zi = -T / 2;
    if (d.door === "open") return;
    if (d.door === "glass") {
      const fr = "#2a2d31", o = { rough: 0.4 };
      box(dw, 0.04, T + 0.04, fr, u, 0, 0, g, o); // threshold
      box(dw, 0.07, T + 0.04, fr, u, dh - 0.07, 0, g, o);
      [u - dw / 2 + 0.035, u + dw / 2 - 0.035].forEach((x) => box(0.07, dh, T + 0.04, fr, x, 0, 0, g, o));
      const pw = dw / 2 + 0.03;
      [[-1, 0.035], [1, -0.035]].forEach(([sd, dz]) => {
        const px = u + sd * (dw / 4 - 0.015);
        const glass = box(pw - 0.1, dh - 0.2, 0.02, "#bcd9ea", px, 0.09, dz, g, { opacity: 0.12, rough: 0.03, metal: 0.2 });
        glass.castShadow = false;
        [px - pw / 2 + 0.03, px + pw / 2 - 0.03].forEach((x) => box(0.06, dh - 0.11, 0.05, fr, x, 0.04, dz, g, o));
        box(pw, 0.06, 0.05, fr, px, 0.04, dz, g, o);
        box(pw, 0.06, 0.05, fr, px, dh - 0.13, dz, g, o);
      });
      box(0.03, 0.55, 0.04, "#c9ccd0", u + 0.1, 0.8, -0.085, g, { metal: 0.85, rough: 0.25 }); // pull handle
      return;
    }
    const wood = d.look || "#9a7151", metal = { metal: 0.85, rough: 0.25 }; // oak veneer (plank textures read as slats on a door)
    [u - dw / 2 + 0.02, u + dw / 2 - 0.02].forEach((x) => box(0.04, dh, T + 0.01, wood, x, 0, 0, g)); // lining
    box(dw, 0.04, T + 0.01, wood, u, dh - 0.04, 0, g);
    [u - dw / 2 - 0.03, u + dw / 2 + 0.03].forEach((x) => box(0.08, dh + 0.06, 0.025, wood, x, 0, zi - 0.0125, g)); // casing
    box(dw + 0.22, 0.08, 0.025, wood, u, dh, zi - 0.0125, g);
    box(dw - 0.08, dh - 0.05, 0.04, wood, u, 0.01, zi + 0.05, g); // leaf
    [0.75, 1.45].forEach((y) => box(dw - 0.26, 0.012, 0.004, "#4a3a2c", u, y, zi + 0.028, g)); // grooves
    const hx = u + dw / 2 - 0.14;
    box(0.05, 0.13, 0.012, "#c9ccd0", hx, 0.95, zi + 0.024, g, metal); // rosette
    box(0.14, 0.022, 0.024, "#c9ccd0", hx - 0.05, 1.03, zi + 0.006, g, metal); // lever
  }

  // Wall in local coords: x along the wall, local +z = outside.
  // wins: [{ u, w, sill, h, curtains }] windows, or [{ u, w, h, door }] doors (see doorIn).
  function wall(len, look, wins, place, baseLook) {
    const g = new THREE.Group();
    let cur = -len / 2;
    (wins || []).slice().sort((a, b) => a.u - b.u).forEach((wn) => {
      const l = wn.u - wn.w / 2, r = wn.u + wn.w / 2;
      if (l > cur) box(l - cur, H, T, look, (cur + l) / 2, 0, 0, g);
      if (wn.door) {
        if (wn.h < H) box(wn.w, H - wn.h, T, look, wn.u, wn.h, 0, g);
        doorIn(g, wn);
        cur = r;
        return;
      }
      if (wn.sill > 0) box(wn.w, wn.sill, T, look, wn.u, 0, 0, g);
      const head = wn.sill + wn.h;
      if (head < H) box(wn.w, H - head, T, look, wn.u, head, 0, g);
      box(wn.w, 0.06, T + 0.04, "#2a2d31", wn.u, wn.sill, 0, g, { rough: 0.4 });
      box(wn.w, 0.06, T + 0.04, "#2a2d31", wn.u, head - 0.06, 0, g, { rough: 0.4 });
      [l + 0.03, r - 0.03].forEach((x) => box(0.06, wn.h, T + 0.04, "#2a2d31", x, wn.sill, 0, g, { rough: 0.4 }));
      if (wn.w > 1.6) box(0.05, wn.h, T + 0.04, "#2a2d31", wn.u, wn.sill, 0, g, { rough: 0.4 });
      const glass = box(wn.w - 0.1, wn.h - 0.1, 0.02, "#bcd9ea", wn.u, wn.sill + 0.05, 0, g, { opacity: 0.12, rough: 0.03, metal: 0.2 });
      glass.castShadow = false;
      if (wn.sill > 0.3) box(wn.w + 0.1, 0.04, 0.3, "#ece9e3", wn.u, wn.sill - 0.04, -0.12, g, { rough: 0.5 });
      if (wn.curtains) {
        box(wn.w + 1.4, 0.03, 0.03, "#2a2d31", wn.u, H - 0.1, -T / 2 - 0.13, g, { metal: 0.6, rough: 0.3 }); // rod
        [-1, 1].forEach((sd) => curtain(g, wn.u + sd * (wn.w / 2 + 0.32), 0.62, H - 0.16, wn.curtains));
      }
      cur = r;
    });
    if (cur < len / 2) box(len / 2 - cur, H, T, look, (cur + len / 2) / 2, 0, 0, g);
    if (!bareRoom) {
      // Skirting board (none in a shell), interrupted at doors.
      let a = -len / 2;
      const cuts = (wins || []).filter((wn) => wn.door).map((wn) => [wn.u - wn.w / 2 - 0.08, wn.u + wn.w / 2 + 0.08]).sort((x, y) => x[0] - y[0]);
      cuts.concat([[len / 2, len / 2]]).forEach(([c0, c1]) => {
        if (c0 > a) box(c0 - a, 0.09, 0.02, baseLook || "#f4f2ee", (a + c0) / 2, 0, -T / 2 - 0.012, g, { rough: 0.6 });
        a = Math.max(a, c1);
      });
    }
    g.position.set(place.x, 0, place.z);
    g.rotation.y = place.ry;
    root.add(g);
    walls.push({ group: g, nx: place.nx, nz: place.nz });
    return g;
  }

  // Ceiling slab with recessed downlights (and a warm light near each).
  function ceilingWith(W, D, lights, bare) {
    const c = box(W + 2 * T, 0.06, D + 2 * T, bare ? "@concrete" : "#efeee9", 0, H, 0, root, { rough: 0.95 });
    c.castShadow = true;
    ceiling.push(c);
    if (bare) {
      // Unfinished shell: one bare bulb on a cable instead of downlights.
      const cable = box(0.01, 0.6, 0.01, "#1d1f22", 0, H - 0.6, 0); ceiling.push(cable);
      const bulb = ball(0.06, "#fff3d6", 0, H - 0.66, 0, root, { emissive: "#ffe7b8", ei: 1.8 }, 1); ceiling.push(bulb);
      const l = new THREE.PointLight(0xffe2b8, 0.7, 9, 2); l.position.set(0, H - 0.75, 0); root.add(l);
      return;
    }
    const step = 1.7;
    for (let x = -W / 2 + 1; x <= W / 2 - 0.9; x += step) {
      for (let z = -D / 2 + 1; z <= D / 2 - 0.9; z += step) {
        const d = cyl(0.06, 0.01, "#fffaf0", x, H - 0.012, z, root, { emissive: "#fff3dc", ei: 1.6 }, 16);
        d.castShadow = false;
        ceiling.push(d);
      }
    }
    (lights || []).forEach(([x, z, y, it]) => {
      const l = new THREE.PointLight(0xffe2b8, it || 0.55, 7.5, 2);
      l.position.set(x, y || H - 0.4, z);
      root.add(l);
    });
  }

  let bareRoom = false;
  function room(W, D, s, wins, looks, lights, bare) {
    bareRoom = !!bare;
    dims = { W, D };
    const floorLook = (looks && looks.floor) || FLOOR[s.floorMat] || "@parquet";
    const wallLook = (looks && looks.wall) || WALL[s.wallFinish] || "#f3f1ec";
    if (!(looks && looks.noFloor)) box(W + 2 * T, 0.12, D + 2 * T, "#9c968c", 0, -0.14, 0); // slab top stays 2 cm below the floor (no z-fighting)
    if (!(looks && looks.noFloor)) {
      const f = box(W, 0.02, D, floorLook, 0, -0.02, 0, root, { rough: floorLook === "@marble" || floorLook === "@porcelain" ? 0.25 : undefined });
      f.castShadow = false;
    }
    wall(W, wallLook, wins.front, { x: 0, z: D / 2 + T / 2, ry: 0, nx: 0, nz: 1 });
    wall(W, wallLook, wins.back, { x: 0, z: -D / 2 - T / 2, ry: Math.PI, nx: 0, nz: -1 });
    wall(D, wallLook, wins.left, { x: -W / 2 - T / 2, z: 0, ry: -Math.PI / 2, nx: -1, nz: 0 });
    wall(D, wallLook, wins.right, { x: W / 2 + T / 2, z: 0, ry: Math.PI / 2, nx: 1, nz: 0 });
    ceilingWith(W, D, lights, bare);
    roomAO(W, D);
  }

  // ---------------------------------------------------------------- decor & furniture
  const real = (id, o, fallback) => K().model(id, root, Object.assign({}, o, { fallback }));
  let artCache = {};
  function artTexture(seedArt) {
    if (artCache[seedArt]) return artCache[seedArt];
    const c = document.createElement("canvas"); c.width = 256; c.height = 192;
    const ctx = c.getContext("2d");
    let s2 = seedArt * 97 + 13; const r = () => { s2 = (s2 * 16807) % 2147483647; return s2 / 2147483647; };
    const pals = [["#e9e3d8", "#c9a27e", "#7a8b7f", "#2f3a3f"], ["#f1ece4", "#d8b4a0", "#9aa7b0", "#3d4a52"], ["#ece7df", "#b9c3b0", "#d6c3a3", "#5a5f55"]];
    const p = pals[seedArt % pals.length];
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, 256, 192);
    for (let k = 0; k < 5; k++) {
      ctx.globalAlpha = 0.65 + r() * 0.3; ctx.fillStyle = p[1 + (k % 3)];
      ctx.beginPath(); ctx.ellipse(40 + r() * 180, 30 + r() * 130, 25 + r() * 60, 20 + r() * 45, r() * 3, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    return (artCache[seedArt] = t);
  }
  // Framed picture on a wall. ry: rotation so it faces into the room.
  function art(x, y, z, ry, w, h, n) {
    const g = new THREE.Group();
    box(w + 0.08, h + 0.08, 0.03, "#1f2124", 0, -0.04, 0, g, { rough: 0.5 });
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: artTexture(n), roughness: 0.9 }));
    pic.position.set(0, h / 2, 0.017); g.add(pic);
    g.position.set(x, y - h / 2, z); g.rotation.y = ry;
    root.add(g);
  }
  function pendant(x, z, big) {
    if (K().photos()) {
      real("modern_ceiling_lamp_01", { x, y: H - 1.17, z, s: big ? 1.4 : 1 });
      ball(0.05, "#fff2d0", x, H - 1.17 + 0.42, z, root, { emissive: "#fff2d0", ei: 1.5 }, 0);
      return;
    }
    const y = H - 1.0;
    box(0.01, H - y, 0.01, "#222", x, y, z);
    cyl(big ? 0.45 : 0.18, big ? 0.12 : 0.25, "#2a2d31", x, y - (big ? 0.12 : 0.25), z, root, { metal: 0.6, rough: 0.3 }, 20, big ? 0.45 : 0.08).castShadow = false;
    ball(big ? 0.1 : 0.07, "#fff2d0", x, y - (big ? 0.14 : 0.27), z, root, { emissive: "#fff2d0", ei: 1.5 }, 0);
  }
  function floorLamp(x, z) {
    cyl(0.16, 0.03, "#2a2d31", x, 0, z, root, { metal: 0.5 }, 18);
    cyl(0.015, 1.5, "#2a2d31", x, 0.03, z, root, { metal: 0.5 }, 8);
    cyl(0.22, 0.32, "#efe6d6", x, 1.45, z, root, { emissive: "#ffe9c4", ei: 0.35, rough: 1 }, 24, 0.17).castShadow = false;
  }
  function plant(x, z, sc) {
    if (K().photos()) { real(rand() > 0.5 ? "potted_plant_01" : "potted_plant_02", { x, z, ry: rand() * 6.28, s: sc || 1 }); return; }
    sc = sc || 1;
    cyl(0.22 * sc, 0.45 * sc, "#d9d4c9", x, 0, z, root, { rough: 0.9 }, 14, 0.26 * sc);
    for (let k = 0; k < 5; k++) ball((0.22 + rand() * 0.12) * sc, ["#4f7d3a", "#5f8f42", "#3f6a33"][k % 3], x + (rand() - 0.5) * 0.35 * sc, (0.6 + rand() * 0.6) * sc, z + (rand() - 0.5) * 0.35 * sc, root, {}, 1);
  }
  function chair(x, z, ry, look) {
    const g = new THREE.Group();
    rbox(0.46, 0.06, 0.46, 0.02, look, 0, 0.44, 0, g);
    rbox(0.46, 0.42, 0.05, 0.02, look, 0, 0.5, -0.21, g);
    [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([a, b]) => box(0.03, 0.44, 0.03, "#2a2d31", a, 0, b, g, { metal: 0.4, rough: 0.4 }));
    g.position.set(x, 0, z); g.rotation.y = ry; root.add(g);
  }
  function sofa(x, z, ry, len, fabric, lshape) {
    const g = new THREE.Group();
    rbox(len, 0.4, 0.95, 0.06, fabric, 0, 0.1, 0, g);
    rbox(len, 0.48, 0.22, 0.08, fabric, 0, 0.45, -0.37, g);
    [-1, 1].forEach((sd) => rbox(0.2, 0.26, 0.95, 0.08, fabric, sd * (len / 2 - 0.1), 0.5, 0, g));
    for (let k = 0; k < 3; k++) rbox(len / 3 - 0.06, 0.14, 0.72, 0.06, fabric, -len / 3 + k * len / 3, 0.5, 0.08, g);
    [-0.6, 0.6].forEach((px) => rbox(0.42, 0.38, 0.12, 0.06, "#d8cfbf", px, 0.62, -0.22, g).rotation.x = -0.25);
    if (lshape) rbox(0.95, 0.4, 1.0, 0.06, fabric, len / 2 - 0.475, 0.1, 0.95, g);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(0.04, 0.1, 0.04, "#2a2d31", a * (len / 2 - 0.1), 0, b * 0.4, g));
    g.position.set(x, 0, z); g.rotation.y = ry; root.add(g);
  }

  function stairs(s, x0, z0) {
    const type = s.stairs || "lshape", m = s.stairsMat || "wood";
    const tread = m === "shell" ? "@concrete" : m === "metalGlass" ? "@wood#c8b49a" : "@wood";
    const body = m === "shell" ? "@concrete" : m === "concreteWood" ? "@microcement" : m === "metalGlass" ? "#2a2d31" : "#f3f1ec";
    const rail = (x1, z1, x2, z2, y1, y2) => {
      const len = Math.hypot(x2 - x1, z2 - z1), rise = y2 - y1;
      const g = new THREE.Group();
      g.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
      g.rotation.y = Math.atan2(-(z2 - z1), x2 - x1);
      const slope = Math.atan2(rise, len);
      if (m === "metalGlass") {
        const p = box(Math.hypot(len, rise), 0.9, 0.02, "#bcd9ea", 0, 0.1, 0, g, { opacity: 0.25, rough: 0.05 });
        p.rotation.z = slope;
      } else {
        const hr = box(Math.hypot(len, rise), 0.05, 0.06, m === "concreteWood" ? "#2a2d31" : "@wood", 0, 0.95, 0, g);
        hr.rotation.z = slope;
        for (let k = 0; k <= 6; k++) { const t = k / 6 - 0.5; box(0.03, 0.95, 0.03, m === "concreteWood" ? "#2a2d31" : "@wood", t * len, t * rise, 0, g); }
      }
      root.add(g);
    };
    const n = 14, rise = H / n;
    if (type === "straight") {
      for (let k = 0; k < n; k++) {
        const x = x0 + 3.4 - k * 0.25;
        box(0.27, 0.05, 1.0, tread, x, (k + 1) * rise - 0.05, z0 + 0.55);
        if (m !== "metalGlass") box(0.25, (k + 1) * rise - 0.05, 0.96, body, x, 0, z0 + 0.55);
      }
      if (m === "metalGlass") box(3.6, 0.12, 0.08, body, x0 + 1.7, 1.4, z0 + 1.05).rotation.z = -Math.atan2(H, 3.5);
      rail(x0 + 3.5, z0 + 1.05, x0 + 0.05, z0 + 1.05, 0, H);
    } else if (type === "spiral") {
      const cx = x0 + 1.2, cz = z0 + 1.2;
      cyl(0.08, H, m === "wood" ? "@wood" : "#2a2d31", cx, 0, cz, root, { metal: 0.5 }, 12);
      for (let k = 0; k < n; k++) {
        const a = k * 0.45;
        const step = box(1.05, 0.05, 0.36, tread, cx + Math.cos(a) * 0.55, (k + 1) * rise - 0.05, cz - Math.sin(a) * 0.55);
        step.rotation.y = a;
        box(0.03, 0.95, 0.03, "#2a2d31", cx + Math.cos(a) * 1.05, (k + 1) * rise, cz - Math.sin(a) * 1.05);
      }
    } else {
      const k1 = 7;
      for (let k = 0; k < k1; k++) {
        const z = z0 + 3.0 - k * 0.27;
        box(1.0, 0.05, 0.29, tread, x0 + 0.55, (k + 1) * rise - 0.05, z);
        if (m !== "metalGlass") box(0.96, (k + 1) * rise - 0.05, 0.27, body, x0 + 0.55, 0, z);
      }
      const ly = (k1 + 1) * rise;
      box(1.05, 0.08, 1.05, tread, x0 + 0.55, ly - 0.08, z0 + 0.55);
      if (m !== "metalGlass") box(1.0, ly - 0.08, 1.0, body, x0 + 0.55, 0, z0 + 0.55);
      for (let k = 0; k < n - k1 - 1; k++) {
        const x = x0 + 1.2 + k * 0.27;
        box(0.29, 0.05, 1.0, tread, x, ly + (k + 1) * rise - 0.05, z0 + 0.55);
        if (m !== "metalGlass") box(0.27, ly + (k + 1) * rise - 0.05, 0.96, body, x, 0, z0 + 0.55);
      }
      rail(x0 + 1.05, z0 + 3.1, x0 + 1.05, z0 + 1.05, 0, ly);
      rail(x0 + 1.05, z0 + 1.05, x0 + 1.05 + (n - k1 - 1) * 0.27, z0 + 1.05, ly, H);
    }
  }

  // ---------------------------------------------------------------- doors per room
  // Interior door 0.9 × 2.1 m; terrace sliding door when the terrace option is on.
  const DOOR_H = 2.1;
  const hasTerraceDoor = (s) => !!s.terrace && s.service !== "renovation";
  const inDoor = (u, w, kind) => ({ u, w: w || 0.9, h: DOOR_H, door: kind || "wood" });
  const terraceDoor = (s, kind) => (s.windows === "panoramic" ? { u: 0, w: 2.0, h: 2.5, door: kind || "glass" } : { u: 0, w: 2.2, h: 2.4, door: kind || "glass" });

  // ---------------------------------------------------------------- rooms
  function living(s) {
    const W = 10, D = 7.5, fin = s.finish || "comfort", prem = fin === "premium", std = fin === "standard";
    const pano = s.windows === "panoramic";
    const curtains = std ? null : prem ? "#e9e2d4" : "#efeae1";
    const win = pano ? { w: 2.6, sill: 0.05, h: 2.6, curtains } : { w: 1.7, sill: 0.8, h: 1.7, curtains };
    room(W, D, s, {
      front: [Object.assign({ u: -2.4 }, win), Object.assign({ u: 2.4 }, win)].concat(hasTerraceDoor(s) ? [terraceDoor(s)] : []),
      right: [Object.assign({ u: 1.2 }, win)],
      back: [inDoor(0.55)], left: []
    }, null, [[2.6, -1.2], [2.7, 2.1], [-2.4, 0.9, H - 0.3, 0.45]]);
    const fronts = FRONTS[s.kitchenStyle] || "#f1efea";
    const counter = prem || s.kitchenStyle === "dark" ? "@marble" : s.kitchenStyle === "oak" ? "#2b2e33" : "@porcelain";
    const handle = s.kitchenStyle === "dark" ? "#b9a27a" : "#2a2d31";
    // Kitchen along the back wall
    const kx1 = 0.4, kx2 = W / 2 - 0.05, kz = -D / 2 + 0.33;
    box(kx2 - kx1, 0.1, 0.52, "#1d1f22", (kx1 + kx2) / 2 - 0.35, 0, kz - 0.02); // toe-kick
    box(kx2 - kx1 - 0.7, 0.78, 0.6, fronts, (kx1 + kx2) / 2 - 0.35, 0.1, kz);
    box(kx2 - kx1 - 0.7, 0.04, 0.64, counter, (kx1 + kx2) / 2 - 0.35, 0.88, kz + 0.02, root, { rough: 0.3 });
    for (let x = kx1 + 0.6; x < kx2 - 0.75; x += 0.6) {
      box(0.006, 0.76, 0.01, "#7a7a7a", x, 0.11, kz + 0.305);
      box(0.32, 0.015, 0.02, handle, x - 0.3, 0.8, kz + 0.315, root, { metal: 0.8, rough: 0.3 });
    }
    box(kx2 - kx1 - 0.7, 0.62, 0.02, prem ? "@marble" : "@porcelain", (kx1 + kx2) / 2 - 0.35, 0.92, -D / 2 + 0.01, root, { rough: 0.25 }); // backsplash
    box(kx2 - kx1 - 0.7, 0.72, 0.36, fronts, (kx1 + kx2) / 2 - 0.35, 1.56, -D / 2 + 0.18);
    box(kx2 - kx1 - 0.7, 0.02, 0.02, "#fff2d6", (kx1 + kx2) / 2 - 0.35, 1.545, -D / 2 + 0.34, root, { emissive: "#fff2d6", ei: 1.2 }); // under-cabinet light
    box(0.68, 2.3, 0.62, fronts, kx2 - 0.34, 0, kz + 0.01); // tall column
    box(0.56, 0.58, 0.02, "#111315", kx2 - 0.34, 0.95, kz + 0.33, root, { rough: 0.15, metal: 0.4 }); // oven
    box(0.56, 0.38, 0.02, "#111315", kx2 - 0.34, 1.6, kz + 0.33, root, { rough: 0.15, metal: 0.4 }); // microwave
    box(0.6, 0.01, 0.5, "#0d0d0e", kx1 + 1.4, 0.92, kz, root, { rough: 0.1, metal: 0.3 }); // cooktop
    box(0.55, 0.02, 0.42, "#c9ccd0", kx1 + 2.6, 0.91, kz, root, { metal: 0.85, rough: 0.25 }); // sink
    cyl(0.02, 0.32, "#c9ccd0", kx1 + 2.6, 0.92, kz - 0.22, root, { metal: 0.9, rough: 0.15 }, 10);
    box(0.02, 0.02, 0.2, "#c9ccd0", kx1 + 2.6, 1.22, kz - 0.13, root, { metal: 0.9, rough: 0.15 });
    if (!std) box(0.7, 0.42, 0.42, "#c9ccd0", kx1 + 1.4, 1.95, -D / 2 + 0.24, root, { metal: 0.85, rough: 0.3 }); // hood
    // Island + stools
    box(2.4, 0.1, 0.8, "#1d1f22", 2.6, 0, -1.25);
    box(2.4, 0.78, 0.9, fronts, 2.6, 0.1, -1.25);
    box(2.7, 0.05, 1.05, counter, 2.6, 0.88, -1.2, root, { rough: 0.3 });
    [1.8, 2.6, 3.4].forEach((x) => { rbox(0.38, 0.06, 0.38, 0.03, "@wood", x, 0.68, -0.45); cyl(0.025, 0.68, "#2a2d31", x, 0, -0.45, root, { metal: 0.5 }, 8); cyl(0.18, 0.02, "#2a2d31", x, 0, -0.45, root, { metal: 0.5 }, 16); });
    [1.9, 2.6, 3.3].forEach((x) => pendant(x, -1.2));
    // Dining
    rbox(2.0, 0.05, 0.95, 0.02, prem ? "@marble" : "@wood", 2.7, 0.73, 2.1);
    [[1.85, 1.75], [3.55, 1.75], [1.85, 2.45], [3.55, 2.45]].forEach(([x, z]) => box(0.05, 0.73, 0.05, "#2a2d31", x, 0, z, root, { metal: 0.4 }));
    [1.95, 2.7, 3.45].forEach((x) => { chair(x, 1.4, 0, "@wood"); chair(x, 2.8, Math.PI, "@wood"); });
    pendant(2.7, 2.1, true);
    // Living area
    const fabric = prem ? "#cbbfae" : std ? "#7d8187" : "#8c8f93";
    if (!std) rbox(3.2, 0.015, 2.4, 0.007, prem ? "#d8cfc0" : "#b9b2a6", -2.6, 0.003, 0.9, root, { rough: 1 });
    real("sofa_02", { x: -1.25, z: 0.9, ry: -Math.PI / 2, s: 1.3 }, () => sofa(-1.3, 0.9, -Math.PI / 2, 2.6, fabric, !std));
    real("modern_coffee_table_01", { x: -2.7, z: 0.9 }, () => box(1.1, 0.35, 0.65, prem ? "@marble" : "@wood", -2.7, 0, 0.9));
    if (!std) { real("modern_arm_chair_01", { x: -3.4, z: 2.75, ry: Math.PI * 0.8 }); floorLamp(hasTerraceDoor(s) ? -1.4 : -1.0, 2.75); }
    // TV / fireplace wall (left)
    const fire = (s.heating || []).includes("fireplace");
    box(0.45, 0.45, 2.2, fronts === "#3a3d42" ? "#3a3d42" : "@wood", -W / 2 + 0.25, 0, 0.9);
    if (fire || prem) {
      box(0.3, H, 2.6, prem ? "@marble" : "@stoneDark", -W / 2 + 0.15, 0, 0.9);
      box(0.32, 0.55, 1.2, "#151515", -W / 2 + 0.18, 0.55, 0.9);
      if (fire) {
        box(0.05, 0.18, 1.0, "#ff8c3a", -W / 2 + 0.36, 0.62, 0.9, root, { emissive: "#ff7a2a", ei: 1.6 });
        const fl = new THREE.PointLight(0xff8a3a, 0.6, 4, 2); fl.position.set(-W / 2 + 0.8, 0.8, 0.9); root.add(fl);
      }
      box(0.06, 0.7, 1.3, "#0c0d0e", -W / 2 + 0.33, 1.55, 0.9, root, { rough: 0.15, metal: 0.3 });
    } else {
      box(0.06, 0.75, 1.35, "#0c0d0e", -W / 2 + 0.12, 1.15, 0.9, root, { rough: 0.15, metal: 0.3 });
    }
    // Wall decor
    art(-1.9, 1.85, -D / 2 + 0.02, 0, 1.0, 0.75, 1);
    if (!std) art(W / 2 - 0.02, 1.7, -1.6, -Math.PI / 2, 0.9, 0.65, 2);
    if (!std) { plant(-W / 2 + 0.6, D / 2 - 0.6, 1.3); plant(W / 2 - 0.5, D / 2 - 0.5, 1.1); }
    if (prem) {
      [0.9, 1.6, 2.3].forEach((y) => box(1.6, 0.04, 0.32, "@wood", -W / 2 + 0.2, y, -1.6));
      for (let k = 0; k < 6; k++) box(0.04, 0.24 + rand() * 0.06, 0.18, ["#7a5c45", "#2f4858", "#b8a07e", "#5b5b5b"][k % 4], -W / 2 + 0.2 - 0.6 + k * 0.06, 0.94, -1.6);
      ball(0.12, "#c9a46a", -W / 2 + 0.3, 1.7, -1.3, root, { metal: 0.6, flat: false }, 2);
    }
    if (s.floors !== "1" && s.service !== "renovation") stairs(s, -W / 2, -D / 2);
  }

  function bedroom(s) {
    const W = 5.6, D = 4.8, fin = s.finish || "comfort", prem = fin === "premium", std = fin === "standard";
    const pano = s.windows === "panoramic";
    const curtains = prem ? "#d9cfc0" : "#ece6db";
    room(W, D, s, { front: [pano ? { u: 0, w: 2.8, sill: 0.05, h: 2.6, curtains } : { u: 0, w: 1.8, sill: 0.8, h: 1.7, curtains }], back: [], left: [inDoor(-1.65)], right: [] },
      null, [[-1.35, -D / 2 + 0.4, 0.95, 0.35], [1.35, -D / 2 + 0.4, 0.95, 0.35], [0, 0.3]]);
    const bz = -D / 2 + 1.15;
    // Upholstered headboard
    rbox(2.3, 1.15, 0.12, 0.05, prem ? "#cbbfae" : s.wallFinish === "woodPanel" ? "@wood" : "#b9b2a6", 0, 0.35, -D / 2 + 0.07);
    // Bed: frame, mattress, duvet with a soft fold, pillows, throw
    rbox(1.95, 0.28, 2.15, 0.04, "@wood#8a6a4c", 0, 0.1, bz);
    rbox(1.85, 0.24, 2.02, 0.08, "#f6f4ef", 0, 0.38, bz + 0.03);
    rbox(1.98, 0.1, 1.45, 0.05, std ? "#dfe3e8" : "#eae6df", 0, 0.58, bz + 0.33);
    rbox(1.98, 0.12, 0.25, 0.06, std ? "#dfe3e8" : "#eae6df", 0, 0.6, bz - 0.4);
    [-0.48, 0.48].forEach((x) => { const p = rbox(0.72, 0.2, 0.42, 0.09, "#ffffff", x, 0.6, bz - 0.78); p.rotation.x = -0.25; });
    if (!std) [-0.3, 0.3].forEach((x) => { const p = rbox(0.5, 0.16, 0.3, 0.07, prem ? "#b49a7c" : "#8c9aa6", x, 0.66, bz - 0.6); p.rotation.x = -0.35; });
    rbox(1.98, 0.04, 0.55, 0.02, prem ? "#7b6a58" : "#6f7f8c", 0, 0.68, bz + 0.78);
    // Nightstands + lamps
    [-1.35, 1.35].forEach((x) => {
      rbox(0.5, 0.48, 0.42, 0.02, s.kitchenStyle === "dark" ? "#3a3d42" : "@wood", x, 0.02, -D / 2 + 0.3);
      cyl(0.07, 0.28, "#d9d4c9", x, 0.5, -D / 2 + 0.3, root, { rough: 0.6 }, 16);
      cyl(0.17, 0.2, "#efe6d6", x, 0.78, -D / 2 + 0.3, root, { emissive: "#ffe9c4", ei: 0.45, rough: 1 }, 20, 0.13).castShadow = false;
    });
    if (!std) rbox(2.8, 0.015, 2.0, 0.007, prem ? "#d8cfc0" : "#b9b2a6", 0, 0.003, bz + 0.6, root, { rough: 1 });
    // Wardrobe with handles
    box(0.62, 2.5, 2.6, FRONTS[s.kitchenStyle] || "#f1efea", -W / 2 + 0.31, 0, 0.6);
    for (let k = 1; k < 4; k++) box(0.012, 2.4, 0.006, "#8a8a8a", -W / 2 + 0.625, 0.05, 0.6 - 1.3 + k * 0.65);
    for (let k = 0; k < 4; k++) box(0.02, 0.4, 0.02, "#2a2d31", -W / 2 + 0.64, 1.0, 0.6 - 1.3 + k * 0.65 + (k % 2 ? -0.06 : 0.06), root, { metal: 0.7, rough: 0.3 });
    if (prem) real("modern_arm_chair_01", { x: W / 2 - 0.9, z: 1.3, ry: -Math.PI * 0.75 }, () => { box(0.8, 0.45, 0.8, "#cbbfae", W / 2 - 0.9, 0.0, 1.3); box(0.8, 0.5, 0.15, "#cbbfae", W / 2 - 0.9, 0.45, 1.65); });
    if (!std) plant(W / 2 - 0.45, -D / 2 + 0.45, 1.1);
    art(0, 2.15, -D / 2 + 0.15, 0, 1.3, 0.6, 3);
  }

  function bathroom(s) {
    const W = 3.6, D = 3.0, style = s.bathStyle || "marble", prem = (s.finish || "comfort") === "premium";
    const tile = style === "marble" ? "@marble" : style === "slate" ? "@slate" : "@microcement";
    room(W, D, s, { front: [{ u: 0.8, w: 0.8, sill: 1.6, h: 0.8 }, inDoor(-0.1, 0.8)], back: [], left: [], right: [] }, { floor: tile, wall: tile }, [[-0.6, -D / 2 + 0.5, 2.1, 0.4]]);
    // Floating vanity with a vessel basin, backlit mirror
    const wood = style === "slate" ? "#2b2e33" : "@wood";
    rbox(1.3, 0.45, 0.5, 0.02, wood, -0.6, 0.4, -D / 2 + 0.25);
    box(1.35, 0.04, 0.52, style === "slate" ? "@marble" : "@porcelain", -0.6, 0.85, -D / 2 + 0.26, root, { rough: 0.2 });
    rbox(0.46, 0.13, 0.36, 0.06, "#ffffff", -0.6, 0.89, -D / 2 + 0.28, root, { rough: 0.15 });
    cyl(0.015, 0.25, "#c9ccd0", -0.6, 0.89, -D / 2 + 0.06, root, { metal: 0.9, rough: 0.15 }, 10);
    const mirror = rbox(0.9, 0.9, 0.03, 0.05, "#b9bfc4", -0.6, 1.2, -D / 2 + 0.03, root, { metal: 0.9, rough: 0.12 }); // soft mirror: avoids reflecting the outdoor sky
    mirror.castShadow = false;
    box(0.96, 0.96, 0.01, "#fff6e0", -0.6, 1.17, -D / 2 + 0.012, root, { emissive: "#fff6e0", ei: 1.1 }).castShadow = false;
    // Wall-hung toilet
    rbox(0.37, 0.36, 0.55, 0.12, "#ffffff", 0.55, 0.22, -D / 2 + 0.33, root, { rough: 0.15 });
    rbox(0.5, 0.75, 0.03, 0.01, "#e9e9e9", 0.55, 0.8, -D / 2 + 0.03, root, { rough: 0.3 });
    // Freestanding bath for premium, walk-in shower otherwise
    if (prem) {
      const tub = K().cyl(0.45, 0.55, "#ffffff", 1.0, 0, 0.6, root, { rough: 0.12 }, 32);
      tub.scale.set(1.7, 1, 1);
      box(0.03, 1.0, 0.03, "#c9ccd0", 1.0, 0.5, 1.15, root, { metal: 0.9, rough: 0.2 });
    } else {
      box(1.0, 0.03, 1.0, tile, -W / 2 + 0.55, 0.002, D / 2 - 0.55);
      box(0.012, 2.0, 1.0, "#bcd9ea", -W / 2 + 1.05, 0.04, D / 2 - 0.55, root, { opacity: 0.2, rough: 0.03 });
      cyl(0.15, 0.02, "#c9ccd0", -W / 2 + 0.5, 2.1, D / 2 - 0.5, root, { metal: 0.9, rough: 0.2 }, 24);
      box(0.3, 0.02, 0.12, "#c9ccd0", -W / 2 + 0.05, 1.4, D / 2 - 0.9, root, { metal: 0.9, rough: 0.2 });
    }
    // Heated towel rail with towels, bottles
    box(0.04, 0.8, 0.5, "#c9ccd0", W / 2 - 0.05, 0.9, -0.2, root, { metal: 0.9, rough: 0.25 });
    rbox(0.08, 0.55, 0.42, 0.03, "#efe9df", W / 2 - 0.12, 1.05, -0.2, root, { rough: 1 });
    [[-0.92, "#d9cdb8"], [-0.82, "#9aa7a0"], [-0.74, "#ffffff"]].forEach(([x, c]) => cyl(0.03, 0.18, c, x, 0.87, -D / 2 + 0.42, root, { rough: 0.4 }, 12));
    plant(prem ? -W / 2 + 0.35 : W / 2 - 0.35, D / 2 - 0.35, 0.7);
  }

  // Shell build ("коробка"): what the client really gets — concrete screed, bare masonry of the chosen
  // wall material, concrete ceiling, a raw concrete staircase, pipe stubs in the bathroom, no furniture.
  const BARE_WALL = { tuff: "@tuff", basalt: "@basalt", block: "@basalt#e4e1db", brick: "@brick" };
  function shell(s, roomId) {
    const wallLook = BARE_WALL[s.walls] || "@tuff";
    const pano = s.windows === "panoramic";
    const looks = { floor: "@concrete", wall: wallLook };
    if (roomId === "bathroom") {
      room(3.6, 3.0, s, { front: [{ u: 0.8, w: 0.8, sill: 1.6, h: 0.8 }, inDoor(-0.1, 0.8, "open")], back: [], left: [], right: [] }, looks, [], true);
      [[-0.9, 0.55], [-0.75, 0.55], [0.55, 0.25]].forEach(([x, y]) => { const p = cyl(0.025, 0.12, "#c9c6bf", x, y, -1.5 + 0.06, root, { rough: 0.6 }, 10); p.rotation.x = Math.PI / 2; });
      cyl(0.055, 0.12, "#8b8f94", 0.55, 0.0, -1.5 + 0.3, root, { rough: 0.6 }, 14);
      cyl(0.05, 0.02, "#3a3d42", -1.25, 0.0, 0.95, root, null, 14);
      return;
    }
    if (roomId === "bedroom") {
      room(5.6, 4.8, s, { front: [pano ? { u: 0, w: 2.8, sill: 0.05, h: 2.6 } : { u: 0, w: 1.8, sill: 0.8, h: 1.7 }], back: [], left: [inDoor(-1.65, 0.9, "open")], right: [] }, looks, [], true);
      box(0.08, 0.12, 0.06, "#c9c6bf", -2.0, 0.3, -2.4 + 0.03); // socket box
      return;
    }
    const win = pano ? { w: 2.6, sill: 0.05, h: 2.6 } : { w: 1.7, sill: 0.8, h: 1.7 };
    room(10, 7.5, s, { front: [Object.assign({ u: -2.4 }, win), Object.assign({ u: 2.4 }, win)].concat(hasTerraceDoor(s) ? [terraceDoor(s, "open")] : []), right: [Object.assign({ u: 1.2 }, win)], back: [inDoor(0.55, 0.9, "open")], left: [] }, looks, [], true);
    if (s.floors !== "1") stairs(Object.assign({}, s, { stairs: s.stairs || "lshape", stairsMat: "shell" }), -5, -3.75);
    // Utility stubs where the kitchen will be
    [[2.6, 0.5], [2.8, 0.5]].forEach(([x, y]) => { const p = cyl(0.02, 0.12, "#c9c6bf", x, y, -3.75 + 0.06, root, { rough: 0.6 }, 10); p.rotation.x = Math.PI / 2; });
  }

  // Indoor pool hall in the basement: pool recessed into a stone floor, tiled basin, moving water,
  // high basement windows, loungers and plants. Size and shape follow the pool options.
  function poolHall(s) {
    const W = 12.5, D = 8.5;
    const [L, Wp] = (s.poolSize || "8x4").split("x").map(Number);
    const deck = s.finish === "premium" ? "@travertine" : "@porcelain";
    room(W, D, s, {
      front: [-3.6, 0, 3.6].map((u) => ({ u, w: 1.8, sill: 2.05, h: 0.7 })), back: [inDoor(4)], left: [], right: []
    }, { floor: deck, wall: "@porcelain", noFloor: true }, [[0, 0, H - 0.5, 0.6], [-4, -2.5, H - 0.4, 0.4], [4, -2.5, H - 0.4, 0.4]]);
    const pz = -0.4, depth = 1.4;
    // Floor around the pool opening
    box((W - L) / 2, 0.02, D, deck, -(W + L) / 4, -0.02, 0, root, { rough: 0.35 });
    box((W - L) / 2, 0.02, D, deck, (W + L) / 4, -0.02, 0, root, { rough: 0.35 });
    const backD = pz - Wp / 2 + D / 2, frontD = D / 2 - (pz + Wp / 2);
    box(L, 0.02, backD, deck, 0, -0.02, -D / 2 + backD / 2, root, { rough: 0.35 });
    box(L, 0.02, frontD, deck, 0, -0.02, D / 2 - frontD / 2, root, { rough: 0.35 });
    // Tiled basin, water and coping
    box(L, 0.04, Wp, "@poolTile", 0, -depth - 0.04, pz, root, { rough: 0.3 });
    box(L, depth, 0.05, "@poolTile", 0, -depth, pz - Wp / 2, root, { rough: 0.3 });
    box(L, depth, 0.05, "@poolTile", 0, -depth, pz + Wp / 2, root, { rough: 0.3 });
    box(0.05, depth, Wp, "@poolTile", -L / 2, -depth, pz, root, { rough: 0.3 });
    box(0.05, depth, Wp, "@poolTile", L / 2, -depth, pz, root, { rough: 0.3 });
    const water = K().mesh(new THREE.BoxGeometry(L, 0.03, Wp), K().waterMat(), root, false);
    water.position.set(0, -0.12, pz);
    [[0, pz - Wp / 2 - 0.15, L + 0.6, 0.3], [0, pz + Wp / 2 + 0.15, L + 0.6, 0.3]].forEach(([x, z, w, d]) => box(w, 0.04, d, "#efece6", x, 0, z, root, { rough: 0.5 }));
    [[-L / 2 - 0.15, pz, 0.3, Wp], [L / 2 + 0.15, pz, 0.3, Wp]].forEach(([x, z, w, d]) => box(w, 0.04, d, "#efece6", x, 0, z, root, { rough: 0.5 }));
    if (s.poolLight !== false) { const pl = new THREE.PointLight(0x46d6ff, 0.9, 7, 2); pl.position.set(0, -0.8, pz); root.add(pl); }
    // Ladder
    [-0.25, 0.25].forEach((dz) => cyl(0.025, 1.6, "#c9ccd0", L / 2 - 0.35, -1.0, pz + Wp / 2 - 0.4 + dz, root, { metal: 0.9, rough: 0.15 }, 10));
    // Jacuzzi option in the corner
    if (s.poolShape === "jacuzzi") {
      cyl(1.1, 0.5, deck, W / 2 - 1.5, 0, D / 2 - 1.5, root, { rough: 0.35 }, 32);
      const jw = K().mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.03, 32), K().waterMat(), root, false);
      jw.position.set(W / 2 - 1.5, 0.46, D / 2 - 1.5);
    }
    // Loungers, plants
    [-2, -0.6, 0.8].forEach((x) => {
      rbox(0.7, 0.28, 1.9, 0.05, "#f4f2ee", x, 0.02, D / 2 - 1.2, root, { rough: 0.8 });
      const back = rbox(0.7, 0.06, 0.7, 0.03, "#f4f2ee", x, 0.55, D / 2 - 2.05, root, { rough: 0.8 }); back.rotation.x = 0.8;
    });
    plant(-W / 2 + 0.6, D / 2 - 0.6, 1.3); plant(W / 2 - 0.6, -D / 2 + 0.6, 1.1);
    art(-W / 2 + 0.02, 1.7, -1.5, Math.PI / 2, 1.2, 0.8, 2);
  }

  function update(s, catalog, roomId) {
    if (!root) return;
    const key = JSON.stringify([roomId, s.floorMat, s.wallFinish, s.kitchenStyle, s.stairs, s.stairsMat, s.bathStyle, s.finish, s.windows, s.heating, s.floors, s.service, s.walls, s.poolSize, s.poolShape, s.poolLight, s.terrace]);
    if (key === lastKey) return;
    const changedRoom = !lastKey || JSON.parse(lastKey)[0] !== roomId;
    lastKey = key;
    roomName = roomId;
    seed = 7;
    clear();
    if (s.service === "shell") shell(s, roomId);
    else if (roomId === "bedroom") bedroom(s);
    else if (roomId === "bathroom") bathroom(s);
    else if (roomId === "pool") poolHall(s);
    else living(s);
    if (changedRoom) frame();
    else ceiling.forEach((c) => (c.visible = view === "eye"));
  }

  function setActive(v) { active = !!v; }
  function setView(v) { if (v !== view) { view = v === "top" ? "top" : "eye"; frame(); } }

  SAH.Interior3D = { init, update, setActive, setView, getView: () => view, get debug() { return { camera, controls, scene }; } };
})();
