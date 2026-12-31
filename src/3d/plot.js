// Everything around the house in the designer: garages, pool, outdoor kitchen, sauna, play area,
// fences, garden styles, water, lighting, solar panels and cameras.
import { THREE, box as B0, cyl as C0, ball as S0, mesh as M0, mat, skin, tris, instBoxes, glassMat, waterMat, rng, scatter, scatterKinds } from './kit.js'
import { finishes } from './skins.js'
import { plantAll } from './nature.js'
import { car } from './car.js'

export function buildPlot(root, s, h, { alive }) {
const plants = [], models = {}, tufts = [], spots = {}, treeSpots = [], nightLights = [], MAX_LIGHTS = 6, night = false, rand = rng(42)
let poolGlow = false
const COL = {
  frame: '#2a2d31', door: '#2b2e33', sill: '#d8d4cc', stone: '@stoneDark', slab: '#3b3f45', deck: '@deck', paving: '@paving', drive: '@drive', poolDeck: '@travertine',
  fencePost: '#2a2d31', gate: '#30343a', metal: '#26292d', solar: '#16233f', lamp: '#ffd38a', white: '#f4f4f2', wood: '@wood', gravel: '@gravel', clay: '#b5784e',
  roof: { metal: '@roof_metal', soft: '@roof_soft', ceramic: '@roof_ceramic' }
}
const box = (w, hh, d, look, x, y, z, p, o) => B0(w, hh, d, look, x, y, z, p || root, o), cyl = (r, hh, look, x, y, z, p, o, seg, r2) => C0(r, hh, look, x, y, z, p || root, o, seg, r2)
const ball = (r, look, x, y, z, p, o, det) => S0(r, look, x, y, z, p || root, o, det), mesh = (g, m, p, shadow) => M0(g, m, p || root, shadow)
const model = (id, it) => (models[id] ??= []).push(it)
const tree = (x, z, sc = 1, fruit) => { treeSpots.push({ x, z, top: 4.6 * sc }); plants.push({ kind: fruit ? 'fruit' : 'oak', x, z, s: sc * (fruit ? 1.15 : .72) }) }
const cypress = (x, z, sc = 1) => { treeSpots.push({ x, z, top: 5.6 * sc, cyp: true }); plants.push({ kind: 'cypress', x, z, s: sc }) }
const olive = (x, z) => { treeSpots.push({ x, z, top: 3.6 }); plants.push({ kind: 'olive', x, z, s: 1 }) }
const multiStem = (x, z) => { treeSpots.push({ x, z, top: 4.4 }); plants.push({ kind: 'multi', x, z, s: .95 }) }
const bush = (x, z, r = .6, c) => plants.push(c === '#8a6fc0' ? { kind: 'lavender', x, z, s: r * 1.3, sy: 1.3 } : { kind: 'hedge', x, z, s: r * 1.05 })
const grassTuft = (x, z) => tufts.push({ x, z, h: .7 + rand() * .35, sx: 1.1, ry: rand() * 6 })
const flowers = (x1, x2, z) => { for (let x = x1; x <= x2; x += .75) plants.push({ kind: 'flowers', x, z: z + (rand() - .5) * .25, s: .46 + rand() * .12 }) }
function lampGlow(w, hh, d, x, y, z, withLight, color) {
  const c = color || COL.lamp
  box(w, hh, d, c, x, y, z, root, { emissive: c, ei: .3, glow: 5 })
  if (withLight && nightLights.length < MAX_LIGHTS) { const l = new THREE.PointLight(c, 14, 11, 1.8); l.position.set(x, y + hh + .15, z); root.add(l); nightLights.push(l) }
}
h.wallLook = finishes[s.facade] || finishes.tuff
  // Panels are laid on the real roof surface: every candidate spot is probed from above.
function solarOnRoof(h) {
  const slopes = new Map()
  for (const [w, d] of [[1.02, 1.7], [1.7, 1.02]]) for (let x = -h.w / 2; x <= h.w / 2; x += w + .03) for (let z = -h.d / 2; z <= h.d / 2; z += d * .96 + .03) {
    const c = h.probe(x, z); if (!c) continue
    const n = c.n, flat = n.y > .995
    if (!flat && (Math.abs(n.z) > Math.abs(n.x)) !== (d > w)) continue
    if (flat && d < w) continue
    const sx = w / 2 + .12, sz = d / 2 * Math.max(.7, n.y) + .12
    if (![[-sx, -sz], [sx, -sz], [-sx, sz], [sx, sz]].every(([a, b]) => { const q = h.probe(x + a, z + b); return q && q.n.dot(n) > .999 && Math.abs((q.y - c.y) * n.y + a * n.x + b * n.z) < .04 })) continue
    const key = [n.x, n.y, n.z].map(v => v.toFixed(1)).join()
    ;(slopes.get(key) ?? slopes.set(key, []).get(key)).push({ x, z, y: c.y, n, w, d, flat })
  }
  // Prefer the slope with the most room; a tie goes to the garden side.
  const best = [...slopes.values()].sort((a, b) => Math.min(b.length, 16) - Math.min(a.length, 16) || a[0].n.z - b[0].n.z)[0] || []
  const mid = best.reduce((t, p) => [t[0] + p.x / best.length, t[1] + p.z / best.length], [0, 0])
  best.sort((a, b) => Math.hypot(a.x - mid[0], a.z - mid[1]) - Math.hypot(b.x - mid[0], b.z - mid[1])).slice(0, 16).forEach(p => {
    const g = new THREE.Group(), up = p.flat ? new THREE.Vector3(0, .93, .37).normalize() : p.n
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up); g.position.set(p.x, p.y + (p.flat ? .42 : .07), p.z)
    box(p.w, .035, p.d, '#b9bdc1', 0, -.02, 0, g, { metal: .8, rough: .35 }); box(p.w - .05, .03, p.d - .05, COL.solar, 0, 0, 0, g, { rough: .12, metal: .35 })
    for (let k = 1; k < 6; k++) box(p.w > p.d ? .006 : p.w - .06, .002, p.w > p.d ? p.d - .06 : .006, '#8fa0b8', p.w > p.d ? (k / 6 - .5) * p.w : 0, .031, p.w > p.d ? 0 : (k / 6 - .5) * p.d, g)
    if (p.flat) for (const s1 of [-1, 1]) box(.05, .36, .05, COL.frame, p.x + s1 * .4, p.y, p.z - .5)
    root.add(g)
  })
  if (best.length) spots.solar = [best[0].n.x * 9 || 0, best[0].n.z * 9 || 9]
}

// ------------------------------------------------------------------ plot
function summerKitchen(s, h, kx, kz) {
  const type = s.kitchenType || "open", kw = 5, kd = 4, kh = 2.8;
  box(kw + 0.6, 0.12, kd + 0.6, COL.paving, kx, 0, kz);
  if (type === "closed") {
    box(kw, kh, 0.3, h.wallLook, kx, 0.12, kz - kd / 2 + 0.15);
    box(0.3, kh, kd, h.wallLook, kx + kw / 2 - 0.15, 0.12, kz);
    const gl = glassMat('solid');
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
    const rr = mesh(tris([[-1, 0, 0.85], [0, 0.8, 0.85], [0, 0.8, -0.85], [-1, 0, 0.85], [0, 0.8, -0.85], [-1, 0, -0.85],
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
  const water = waterMat();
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
    const l = new THREE.PointLight(0x46d6ff, 11.2, 10, 2);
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
  const water = waterMat();
  if (s.fountain) {
    const fx = hw * 0.5 + 3.4, fz = hd + 7.2;
    cyl(1.5, 0.5, "@travertine", fx, 0, fz, root, null, 28);
    const wd = mesh(new THREE.CylinderGeometry(1.32, 1.32, 0.05, 28), water, root, false); wd.position.set(fx, 0.47, fz);
    cyl(0.16, 1.2, "@travertine", fx, 0.45, fz, root, null, 12);
    cyl(0.6, 0.15, "@travertine", fx, 1.6, fz, root, null, 20, 0.3);
    const jet = mesh(new THREE.ConeGeometry(0.55, 0.9, 16, 1, true), mat("#bfe7f7", { opacity: 0.45, double: true, rough: 0.05 }), root, false);
    jet.position.set(fx, 2.05, fz); jet.rotation.x = Math.PI;
    if (s.lighting) lampGlow(0.12, 0.05, 0.12, fx, 0.5, fz + 0.9, true, "#9fe3ff");
  }
  const px = hw + 7, pz = Math.min(hd + 6, front - 4.5);
  if (s.pond) {
    const pondM = mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.05, 32), water, root, false);
    pondM.scale.set(1.35, 1, 1); pondM.position.set(px, 0.06, pz);
    const bed = mesh(new THREE.CylinderGeometry(2.25, 2.25, 0.04, 32), mat("#2f4a3e"), root, false);
    bed.scale.set(1.35, 1, 1); bed.position.set(px, 0.02, pz);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; model(k % 3 ? "stone_01" : "stone_01", { x: px + Math.cos(a) * 3.1, z: pz + Math.sin(a) * 2.35, ry: rand() * 6.28, s: 3.5 + rand() * 4 }); }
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

function landscape(s, b, hw, hd, dx, dw, px, pf) {
  const { left, right, front, back } = b;
  const pb = s.terrace ? pf + 0.1 : hd + 1.1; // front planting line
  const style = s.landscapeStyle || "armenian";
  if (style === "armenian") {
    // Fruit orchard along the back fence and a grape arch over the entrance path.
    const fruits = ["#f39c34", "#c0392b"];
    for (let x = -left + 3; x < right - 2; x += 4.2) if (!(s.kids && x > hw + 3 && x < hw + 12)) tree(x, -back + 2.4, 0.9, fruits[Math.floor(rand() * 2)]);
    const z1 = pf + 1, z2 = Math.max(z1 + 2.4, Math.min(front - 1.5, pf + 6.5));
    for (let z = z1; z <= z2; z += 1.8) [-1.2, 1.2].forEach((x) => box(0.12, 2.5, 0.12, COL.wood, px + x, 0, z));
    for (let z = z1; z <= z2; z += 0.6) box(2.7, 0.08, 0.08, COL.wood, px, 2.5, z);
    for (let z = z1; z <= z2; z += 0.9) plants.push({ kind: "vine", x: px, y: 2.5, z, s: 1, ry: 0 }); for (let z = z1; z <= z2; z += 0.9) ball(0.09, "#4a2350", px + (rand() - 0.5) * 2, 2.33, z, root, {}, 1);
    tree(right - 3, front - 4, 1, fruits[1]); tree(-left + 1.5, front - 6, 0.9, fruits[0]);
    flowers(2.4, 5.6, front - 2.2, ["#e35d6a", "#f2c14e", "#ffffff"]);
  } else if (style === "modern") {
    box(Math.max(1, hw - 2.4), 0.06, 1.2, COL.gravel, (hw + 2.4) / 2, 0, pb);
    box(Math.max(1, hw - 2.4), 0.06, 1.2, COL.gravel, -(hw + 2.4) / 2, 0, pb);
    if (hw > 3.4) [1, -1].forEach((sd) => { for (let k = 0; k < 6; k++) grassTuft(sd * (2.9 + k * (hw - 3) / 6), pb) });

    [[right - 3, front - 4], [right - 3, -back + 4], [-left + 3, -back + 4]].forEach(([x, z]) => multiStem(x, z));
    box(5, 0.06, 2.4, COL.gravel, right - 4.5, 0, 0);
    model("stone_fire_pit", { x: right - 4.5, y: 0.19, z: 0 });
    [-1.9, -1.2, 1.2, 1.9].forEach((o) => { grassTuft(right - 4.5 + o, -0.8); grassTuft(right - 4.5 + o, 0.8); });
    [-2.6, 2.6].forEach((x) => model("planter_box_01", { x: px + x, z: pf + 0.6 }));
  } else if (style === "english") {
    [[-left + 3, -back + 3, 1.2], [right - 3, -back + 3, 1.1], [right - 3, front - 4, 1], [-left + 1.5, front - 6, 0.9], [right - 6, -back + 8, 0.9]].forEach(([x, z, sc]) => tree(x, z, sc));
    const colors = ["#e35d6a", "#f2c14e", "#b07ad6", "#f08a4b", "#ffffff", "#e889b5"];
    box(Math.max(1, hw - 2.4), 0.08, 1.1, "#4a382b", (hw + 2.4) / 2, 0, pb);
    box(Math.max(1, hw - 2.4), 0.08, 1.1, "#4a382b", -(hw + 2.4) / 2, 0, pb);
    flowers(2.5, hw - 0.6, pb, colors, 0.3); flowers(-hw + 0.6, -2.5, pb, colors, 0.3);
    flowers(-left + 2, right - 2, front - 1, colors, 0.45);
    
    for (let z = pf + 1; z < front - 1; z += 1.9) [-1.5, 1.5].forEach((x) => bush(px + x, z, 0.42, "#2f6b33"));
  } else {
    // Mediterranean: cypress rows, lavender, olives, gravel edging.
    for (let x = -left + 2; x < right - 1; x += 2.4) if (!(s.kids && x > hw + 3 && x < hw + 12)) cypress(x, -back + 1, 0.95 + rand() * 0.15);
    for (let z = -back + 4; z < front - 2; z += 2.6) cypress(right - 1, z, 0.9);
    [[right - 4, front - 4.5], [-left + 3, front - 6], [right - 6, -back + 7]].forEach(([x, z]) => olive(x, z));
    for (let z = pf + 0.9; z < front - 1; z += 0.6) [-1.3, 1.3].forEach((x) => bush(px + x, z, 0.42, "#8a6fc0"));
    box(1.2, 0.05, front - pf - 0.6, COL.gravel, px - 2.3, 0, (front + pf + 0.6) / 2);
    box(1.2, 0.05, front - pf - 0.6, COL.gravel, px + 2.3, 0, (front + pf + 0.6) / 2);
  }
  for (let x = -hw + 1; x < hw - 0.5; x += 1.6) if (Math.abs(x - px) > 2.6 && style !== "modern" && style !== "english") bush(x, pb, 0.5);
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
    instBoxes(pillars, 0.5, fh + 0.15, 0.5, "@basalt", run);
    instBoxes(bars, 0.04, fh - 0.6, 0.04, COL.metal, run, { metal: 0.6, rough: 0.4 });
    box(len, 0.05, 0.06, COL.metal, 0, fh - 0.1, 0, run, { metal: 0.6, rough: 0.4 });
  } else if (type === "picket") {
    const slats = [];
    for (let x = -len / 2 + 0.06; x < len / 2; x += 0.15) slats.push([x, 0.1, 0]);
    instBoxes(slats, 0.1, fh - 0.15, 0.03, "#6b4f3a", run, { metal: 0.3, rough: 0.5 });
    [0.45, fh - 0.4].forEach((y) => box(len, 0.05, 0.05, COL.metal, 0, y, -0.04, run));
  } else if (type === "profile") {
    box(len, fh, 0.05, "@profileSheet", 0, 0.05, 0, run);
  } else {
    box(len, fh, 0.1, "@fenceWood", 0, 0, 0, run);
  }
  if (type !== "stoneMetal" && type !== "stone") {
    const posts = [];
    for (let x = -len / 2; x <= len / 2 + 0.01; x += 3) posts.push([x, 0, 0]);
    instBoxes(posts, 0.14, fh + 0.1, 0.14, COL.fencePost, run);
  }
}

function layout(s, h) {
  const hw = h.w / 2, hd = h.d / 2;
  const garage = s.garage || "none";
  const garageW = { none: 0, carport: 6, g1: 4.4, g2: 7.2, g3: 10.2, under: 0 }[garage];
  let left = hw + 14.5, right = hw + 12, front = hd + 13.5, back = hd + 18;
  // The plot grows with the client's plot area; the layout above is the minimum it needs.
  const need = (left + right) * (front + back), want = Math.max(150, +s.plotArea || 800);
  if (want > need) { const k = Math.min(3, Math.sqrt(want / need)); left *= k; right *= k; front *= k; back *= k; }
  else if (want < need) {
    // A small plot: the border comes closer, but never cuts through anything standing in the garden.
    const pool = s.pool && s.poolPlace !== "indoor", l0 = hw + 1.5 + Math.max(3.6, garageW || 3.6) + 1, side = s.landscape || pool || s.water || s.kids;
    const min = [side || s.gazebo || s.sauna ? left : l0, side || s.kitchen ? right : hw + (garage === "under" ? 5.2 : 3.2), side ? front : hd + 7.5, side || s.gazebo || s.sauna ? back : hd + 3.2], max = [left, right, front, back];
    let k = 1; for (; k > 0; k -= .02) { const q = max.map((v, i) => min[i] + (v - min[i]) * k); [left, right, front, back] = q; if ((left + right) * (front + back) <= want) break; }
  }
  const bounds = { left, right, front, back };

  // Driveway: to the side garage, or straight to the basement garage door.
  const dw = Math.max(3.6, garageW || 3.6);
  const dx = -(hw + 1.5 + dw / 2);
  const driveFrom = garageW ? hd : hd - 4;
  box(dw, 0.04, front - driveFrom, COL.drive, dx, 0, (driveFrom + front) / 2);
  const pathX = h.doorX || 0, pf = hd + (s.terrace ? 4.3 : 2.75);
  for (let z = pf + 0.35; z < front - 0.4; z += 0.78) box(1.7, 0.05, 0.6, COL.paving, pathX, 0, z);
  if (garage === "under") {
    // The basement garage is served by a car lift beside the house.
    const lx = hw + 2.2, lz = hd - 3.2;
    box(3.5, 0.06, 6, "#5b6064", lx, 0, lz, root, { metal: 0.5, rough: 0.5 });
    [-1, 1].forEach((k) => { box(0.12, 0.09, 6, "#c9a23a", lx + k * 1.6, 0, lz); [-1, 1].forEach((e) => box(0.16, 2.6, 0.16, COL.frame, lx + k * 1.66, 0, lz + e * 2.85, root, { metal: 0.5, rough: 0.4 })); });
    box(3.7, 0.16, 6.2, COL.slab, lx, 2.6, lz);
    car(root, lx, lz + 0.1, 0);
    box(3.4, 0.04, front - lz - 3, COL.drive, lx, 0, (front + lz + 3) / 2);
    spots.garage = [lx, lz];
  } else if (garage !== "none") spots.garage = [dx, hd];
  if (garage === "carport") {
    const gd = 6.5, gz = hd - gd / 2;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => box(0.22, 2.7, 0.22, COL.slab, dx + sx * (garageW / 2 - 0.2), 0, gz + sz * (gd / 2 - 0.2)));
    box(garageW + 0.4, 0.2, gd + 0.4, COL.wood, dx, 2.7, gz);
    car(root, dx, gz, 0);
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
    car(root, dx - (n > 1 ? garageW / 4 : 0), hd + 3.4, 0);
  }

  const terraceInfo = s.terrace ? { tx: 0, tz: hd + 1.3, tw: h.w - 0.9, td: 2.6, y: 3.45 } : null;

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
    const rr = mesh(tris([
      [-1.9, 0, 1.8], [0, 1.1, 1.8], [0, 1.1, -1.8], [-1.9, 0, 1.8], [0, 1.1, -1.8], [-1.9, 0, -1.8],
      [1.9, 0, 1.8], [1.9, 0, -1.8], [0, 1.1, -1.8], [1.9, 0, 1.8], [0, 1.1, -1.8], [0, 1.1, 1.8]
    ]), mat(COL.slab, { double: true, flat: true }));
    rr.position.set(sx, 2.5, sz);
    box(0.9, 2, 0.08, COL.door, sx, 0, sz + 1.53);
    box(0.4, 1.2, 0.4, COL.stone, sx + 0.9, 2.6, sz - 0.6);
  }

  if (s.kids) kidsZone(s, hw + 7.5, -hd - 10);

  if (s.ac) model("exterior_aircon_unit", { x: hw + 0.3, y: 0.32, z: -hd + 2.2, ry: -Math.PI / 2 });
  if ((s.heating || []).includes("heatpump")) box(1.2, 1.1, 0.5, "#cfd2d4", hw * 0.5, 0, -hd - 0.45, root, { rough: 0.5 });
  // Ventilation: fresh-air intake and exhaust grilles on the side wall
  if (s.vent) [0, 1].forEach((k) => box(0.06, 0.32, 0.32, "#c9ccd0", -hw - 0.04, .5 + 2.2, -hd * 0.3 + k * 0.9, root, { metal: 0.6, rough: 0.4 }));

  if (s.solar) solarOnRoof(h);

  if (s.ev) {
    box(0.28, 1.3, 0.22, COL.white, dx + dw / 2 + 0.5, 0, hd + 2, root, { rough: 0.4 });
    box(0.2, 0.08, 0.24, "#33d17a", dx + dw / 2 + 0.5, 1.05, hd + 2, root, { emissive: "#33d17a", ei: 1.2 });
  }
  if (s.cctv) [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => model("security_camera_01", { x: sx * (hw + 0.05), y: h.wallTop - 0.7, z: sz * (hd + 0.05), ry: Math.atan2(sx, sz) }));
  if (s.alarm) box(0.3, 0.3, 0.12, "#d83a3a", 1.2, .5 + 2.3, hd + 0.08, root, { emissive: "#d83a3a", ei: 0.4 });

  if (s.landscape) landscape(s, bounds, hw, hd, dx, dw, pathX, pf);
  else if (!s.terrace) { bush(-hw + 1, hd + 1.1, 0.5); bush(hw - 1, hd + 1.1, 0.5); }

  // Garden lighting: each kind is visible by day and really lights the garden in Night mode.
  if (s.lighting) {
    if (s.lightPath) {
      let k = 0;
      for (let z = pf + 0.8; z < front - 1; z += 2.6, k++) [-1.4, 1.4].forEach((x, i) => {
        cyl(0.07, 0.75, COL.frame, pathX + x, 0, z, root, null, 8);
        lampGlow(0.18, 0.12, 0.18, pathX + x, 0.75, z, i === 0 && k % 2 === 0);
      });
      for (let z = hd + 3; z < front - 1; z += 4) { cyl(0.07, 0.75, COL.frame, dx + dw / 2 + 0.35, 0, z, root, null, 8); lampGlow(0.18, 0.12, 0.18, dx + dw / 2 + 0.35, 0.75, z, false); }
    }
    if (s.lightFacade) {
      [-hw + 0.8, -0.95, 0.95, hw - 0.8].forEach((x, i) => lampGlow(0.14, 0.3, 0.1, x, .5 + 2.2, hd + 0.08, i === 0 || i === 3));
      [-hw + 0.8, hw - 0.8].forEach((x) => lampGlow(0.1, 0.3, 0.14, x, .5 + 2.2, -hd - 0.08, false));
    }
    if (s.lightTrees) {
      // A ground uplight at every tree (broad-leaf trees first), each really lighting its crown at night.
      const spots = treeSpots.filter((t) => !t.cyp).concat(treeSpots.filter((t) => t.cyp));
      spots.slice(0, 14).forEach((t) => {
        box(0.24, 0.07, 0.24, COL.frame, t.x + 0.7, 0, t.z + 0.7, root, { metal: 0.4, rough: 0.4 });
        box(0.16, 0.02, 0.16, "#fff3d6", t.x + 0.7, 0.07, t.z + 0.7, root, { emissive: "#fff3d6", ei: 0.3, glow: 3 });
        if (nightLights.length < MAX_LIGHTS) {
          const l = new THREE.PointLight(0xffefd0, 19.2, t.top + 3, 2);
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
      if (nightLights.length < MAX_LIGHTS) { const l = new THREE.PointLight(0xffe2a8, 8, 8, 2); l.position.set(t.tx, t.y - 0.5, t.tz); l.visible = night; root.add(l); nightLights.push(l); }
    }
  }

  if (s.irrigation) {
    [[-hw - 4, front - 5], [hw + 4, front - 5], [hw + 3, -hd - 2], [-hw - 3, -hd - 6], [0.0 + 3, front - 3], [hw + 8, 0]].forEach(([x, z]) => {
      cyl(0.07, 0.16, COL.frame, x, 0, z, root, null, 8);
      cyl(0.05, 0.04, "#33383c", x, 0.16, z, root, { emissive: "#3f8fd6", ei: 0.4 }, 8);
      for (let a = 0; a < 6; a++) {
          const jet = mesh(new THREE.TorusGeometry(0.75, 0.007, 4, 14, Math.PI), mat("#eef8fb", { opacity: 0.5, rough: 0.2 }), root, false);
          jet.scale.y = 0.9; jet.rotation.y = a * Math.PI / 3; jet.position.set(x + Math.cos(-a * Math.PI / 3) * 0.75, 0.12, z + Math.sin(-a * Math.PI / 3) * 0.75);
        }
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

  // Without a fence the plot edge is marked by a low kerb.
  if (!s.fence) [[0, front, left + right, 0.14], [0, -back, left + right, 0.14]].forEach(([x, z, w, d]) => box(w, 0.07, d, "#bdb3a2", (right - left) / 2, 0, z)), [-left, right].forEach((x) => box(0.14, 0.07, front + back, "#bdb3a2", x, 0, (front - back) / 2));
  // Sloping plots: terraces held by basalt retaining walls behind the house.
  if (s.terrain && s.terrain !== "flat") {
    const n = s.terrain === "steep" ? 3 : 1, step = s.terrain === "steep" ? 1.15 : 0.9;
    for (let k = 0; k < n; k++) {
      const z = -back - 0.6 - k * 3.6;
      box(left + right + 2, (k + 1) * step, 0.45, "@basalt", (right - left) / 2, 0, z); box(left + right + 2.1, 0.08, 0.6, COL.sill, (right - left) / 2, (k + 1) * step, z);
      box(left + right + 2, 0.05, k === n - 1 ? 9 : 3.4, "#5f7a2c", (right - left) / 2, (k + 1) * step - 0.05, z - (k === n - 1 ? 4.7 : 1.9));
      for (let x = -left + 2; x < right; x += 3.4) plants.push({ kind: k % 2 ? "fruit" : "hedge", x: x + rand() * 1.2, y: (k + 1) * step, z: z - 1.7, s: k % 2 ? 0.9 : 0.7 });
    }
    spots.terrain = [0, -back - 2];
  }
  // Meter cabinet at the gate when the utilities are already on the plot.
  if (s.utilities === "connected") { box(0.6, 1.1, 0.28, "#d9dad6", dx - dw / 2 - 0.9, 0, front - 0.5, root, { rough: 0.5 }); box(0.5, 0.5, 0.02, "#9aa09f", dx - dw / 2 - 0.9, 0.5, front - 0.35, root, { rough: 0.4 }); }
  if (s.pool && s.poolPlace !== "indoor") spots.pool = [hw * 0.4, -(hd + 7), undefined, .66];
  if (s.water) spots.water = s.fountain ? [hw * 0.5 + 3.4, hd + 7.2, -.12, .42] : [hw + 7, hd + 5];
  if (s.kitchen) spots.kitchen = [kx, kz, -.12, .3];
  if (s.gazebo) spots.gazebo = [-(hw + 6), -(hd + 11)];
  if (s.sauna) spots.sauna = [-(hw + 7.5), -(hd + 4)];
  if (s.kids) spots.kids = [hw + 7.5, -hd - 10];
  if (s.fence) spots.fence = [0, front];
  // Small devices are shown close: x, z, turn, tilt, zoom, height.
  if (s.ac) spots.ac = [hw + 0.3, -hd + 2.2, 1.2, .3, 2.4, .6];
  if (s.cctv) spots.cctv = [hw, hd, .7, .16, 2.6, h.wallTop - 0.7];
  if (s.ev) spots.ev = [dx + dw / 2 + 0.5, hd + 2, .35, .3, 2.2, .7];
  return bounds;
}
const bounds = layout(s, h)
root.userData.bounds = bounds; root.userData.spots = spots; root.userData.poolGlow = poolGlow
root.userData.after = parent => {
  plantAll(plants, parent)
  for (const [id, items] of Object.entries(models)) scatter(id, items, parent, alive)
  scatterKinds('grass_medium_01', tufts, parent, alive)
}
return nightLights
}
