// Trees, lawn blades and flower beds. All plants are instanced: one draw call per kind.
import { THREE, mat, scatterKinds, rng } from './kit.js'

const leafSpec = {
  broad: { a: ['#4c6b22', '#6d8b2e', '#86a13c', '#3b5a1c'], len: 34, wide: .46, n: 60 },
  fruit: { a: ['#4f6d27', '#6f8c34', '#8aa345', '#41601f'], len: 30, wide: .55, n: 54, dots: ['#e79a3a', '#d9772b'] },
  olive: { a: ['#6d7a52', '#8c9869', '#a9b28a', '#59663f'], len: 30, wide: .22, n: 78 },
  conifer: { a: ['#24401f', '#2f5227', '#3c6330', '#1c3318'], len: 26, wide: .16, n: 150 },
  vine: { a: ['#52752a', '#719438', '#8dab49', '#3e5e1f'], len: 44, wide: .8, n: 30, dots: ['#4b2a5c', '#5d3870'] },
  hedge: { a: ['#33511f', '#446a29', '#5a8034', '#274218'], len: 20, wide: .5, n: 130 },
  lavender: { a: ['#6e7c58', '#7f8c66', '#8a7ac0', '#9b86d1'], len: 40, wide: .1, n: 90, up: true },
  flowers: { a: ['#4e7430', '#5f8a3a', '#e9e2ee', '#d889a8', '#f0c75a', '#a98bd0'], len: 26, wide: .3, n: 70, dots: ['#fff6f0', '#e58aa6', '#f3c44e', '#b48cd8'] }
}
const cache = new Map()
function leafCard(kind) {
  if (cache.has(kind)) return cache.get(kind)
  const s = leafSpec[kind], c = document.createElement('canvas'), S = 256
  c.width = c.height = S
  const x = c.getContext('2d'), r = rng(kind.length * 991 + kind.charCodeAt(0))
  const twig = (a, l) => { x.strokeStyle = '#4b3b26'; x.lineWidth = 2; x.beginPath(); x.moveTo(S / 2, S / 2); x.lineTo(S / 2 + Math.cos(a) * l, S / 2 + Math.sin(a) * l); x.stroke() }
  if (!s.up) for (let i = 0; i < 7; i++) twig(i * .9, S * .38)
  for (let i = 0; i < s.n; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * S * .4, px = S / 2 + Math.cos(a) * d, py = s.up ? S - 6 - r() * S * .5 : S / 2 + Math.sin(a) * d
    const l = s.len * (.65 + r() * .6), w = l * s.wide
    x.save(); x.translate(px, py); x.rotate(s.up ? -Math.PI / 2 + (r() - .5) * .9 : a + (r() - .5) * 1.8)
    const g = x.createLinearGradient(0, -w / 2, 0, w / 2), col = s.a[Math.floor(r() * s.a.length)]
    g.addColorStop(0, col); g.addColorStop(.5, s.a[Math.floor(r() * 2)]); g.addColorStop(1, col)
    x.fillStyle = g; x.beginPath(); x.moveTo(-l / 2, 0); x.quadraticCurveTo(0, -w * .75, l / 2, 0); x.quadraticCurveTo(0, w * .75, -l / 2, 0); x.fill()
    x.strokeStyle = 'rgba(235,240,190,.22)'; x.lineWidth = 1; x.beginPath(); x.moveTo(-l / 2, 0); x.lineTo(l / 2, 0); x.stroke()
    x.restore()
  }
  if (s.dots) for (let i = 0; i < (kind === 'flowers' ? 34 : 7); i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * S * .4, q = kind === 'flowers' ? 5 + r() * 6 : 7 + r() * 4
    x.fillStyle = s.dots[Math.floor(r() * s.dots.length)]; x.beginPath(); x.arc(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, q, 0, 7); x.fill()
    x.fillStyle = 'rgba(255,255,255,.3)'; x.beginPath(); x.arc(S / 2 + Math.cos(a) * d - q * .3, S / 2 + Math.sin(a) * d - q * .3, q * .35, 0, 7); x.fill()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: .42, side: THREE.DoubleSide, roughness: .75, envMapIntensity: .8 })
  // Light shining through leaves.
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;') }
  cache.set(kind, m)
  return m
}
const Y = new THREE.Vector3(0, 1, 0)
// A branch as a bent tapered tube.
function tube(out, a, b, r1, r2, seg = 7) {
  const d = b.clone().sub(a), len = d.length(); d.normalize()
  const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < .9 ? Y : new THREE.Vector3(1, 0, 0)).normalize(), v = new THREE.Vector3().crossVectors(d, u)
  const ring = (c, r, t) => Array.from({ length: seg + 1 }, (_, i) => { const f = i / seg * Math.PI * 2, n = u.clone().multiplyScalar(Math.cos(f)).addScaledVector(v, Math.sin(f)); return [c.clone().addScaledVector(n, r), n, i / seg * 1.1 * r1 * 6, t] })
  const A = ring(a, r1, 0), B = ring(b, r2, len)
  for (let i = 0; i < seg; i++) for (const q of [A[i], A[i + 1], B[i + 1], A[i], B[i + 1], B[i]]) { out.p.push(...q[0]); out.n.push(...q[1]); out.t.push(q[2], q[3] / 1.1) }
}
function cards(out, c, size, centre, R, r, n = 3, flat = 0) {
  const q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), k = new THREE.Vector3()
  for (let j = 0; j < n; j++) {
    q.setFromEuler(e.set(r() * 3.14 * (1 - flat), r() * 6.28, r() * 3.14 * (1 - flat)))
    const s = size * (.75 + r() * .5)
    for (const [a, b] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, -.5], [.5, .5], [-.5, .5]]) {
      p.set(a * s, b * s, 0).applyQuaternion(q).add(c)
      out.p.push(p.x, p.y, p.z); out.t.push(a + .5, b + .5)
      k.copy(p).sub(centre).divide(R); k.y += .35; k.normalize(); out.n.push(k.x, k.y, k.z)
    }
  }
}
const blank = () => ({ p: [], n: [], t: [] })
const geo = o => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.t, 2)); return g }
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const shapes = new Map()
// Unit plants, about their natural size in metres.
function plant(kind, variant) {
  const key = kind + variant
  if (shapes.has(key)) return shapes.get(key)
  const r = rng(77 + variant * 131 + kind.length * 17), wood = blank(), leaf = blank()
  let look = 'broad'
  if (kind === 'cypress') {
    look = 'conifer'; tube(wood, V(0, 0, 0), V(0, 1, 0), .11, .08)
    for (let i = 0; i < 300; i++) { const h = .35 + 5.3 * Math.pow(i / 300, .85), t = (h - .35) / 5.3, w = .62 * Math.pow(1 - t, .62) * Math.min(1, .5 + t * 5), a = r() * 6.28, k = Math.sqrt(.3 + .7 * r()); cards(leaf, V(Math.cos(a) * w * k, h, Math.sin(a) * w * k), .6, V(0, h - .2, 0), V(1, 2, 1), r, 1) }
  } else if (kind === 'vine') {
    look = 'vine'
    for (let i = 0; i < 34; i++) cards(leaf, V((r() - .5) * 2.8, .05 + r() * .28, (r() - .5) * 1.1), .62, V(0, -.5, 0), V(1.4, 1, 1), r, 1, .55)
    for (let i = 0; i < 6; i++) cards(leaf, V((r() > .5 ? 1 : -1) * 1.2, -r() * 1.9, (r() - .5) * .5), .5, V(0, -1, 0), V(1, 1, 1), r, 1)
  } else if (kind === 'hedge' || kind === 'lavender' || kind === 'flowers') {
    look = kind
    const n = kind === 'hedge' ? 90 : 26
    for (let i = 0; i < n; i++) { const a = r() * 6.28, b = Math.acos(1 - r() * 1.25), k = .8 + .2 * r(), x = Math.sin(b) * Math.cos(a) * k, y = Math.cos(b) * k, z = Math.sin(b) * Math.sin(a) * k; cards(leaf, kind === 'hedge' ? V(x * .8, .75 + y * .75, z * .8) : V(x * .75, .34 + Math.max(0, y) * .3, z * .75), kind === 'hedge' ? .5 : .85, V(0, .3, 0), V(1, 1, 1), r, 1, kind === 'hedge' ? 0 : .72) }
  } else {
    const spec = { oak: [2.6, 3.4, 'broad', .24, 5], fruit: [1.45, 2.1, 'fruit', .13, 4], olive: [1.3, 1.9, 'olive', .19, 4], multi: [1.9, 1.9, 'broad', .07, 4], pot: [.34, .62, 'olive', .022, 4] }[kind]
    const [H, R, l, w, depth] = spec
    look = l
    const tips = []
    const grow = (a, dir, len, rad, d) => {
      const bend = dir.clone().add(V((r() - .5) * .35, .06, (r() - .5) * .35)).normalize(), m = a.clone().addScaledVector(dir, len * .5), b = m.clone().addScaledVector(bend, len * .5)
      tube(wood, a, m, rad, rad * .86, d ? 5 : 9); tube(wood, m, b, rad * .86, rad * .68, d ? 5 : 9)
      if (d >= 2) tips.push(m)
      if (d >= depth) { tips.push(b); return }
      const n = d === 0 ? 4 + (r() > .5 ? 1 : 0) : 2 + (r() > .45 ? 1 : 0), spin = r() * 6.28
      for (let i = 0; i < n; i++) {
        const t = spin + i / n * 6.28 + (r() - .5) * .6, open = d === 0 ? .62 + r() * .45 : .45 + r() * .5
        const side = V(Math.cos(t), 0, Math.sin(t)), nd = bend.clone().multiplyScalar(Math.cos(open)).addScaledVector(side, Math.sin(open)).normalize()
        grow(b, nd, len * (d === 0 ? R / H * .5 : .72) * (.85 + r() * .3), rad * .58, d + 1)
      }
    }
    if (kind === 'multi') for (const k of [0, 1, 2, 3]) grow(V(Math.cos(k * 1.6) * .16, 0, Math.sin(k * 1.6) * .16), V(Math.cos(k * 1.6) * .22, 1, Math.sin(k * 1.6) * .22).normalize(), H, w, 0)
    else grow(V(0, 0, 0), V((r() - .5) * .16, 1, (r() - .5) * .16).normalize(), H, w, 0)
    const box = new THREE.Box3().setFromPoints(tips), c = box.getCenter(V(0, 0, 0)), s = box.getSize(V(0, 0, 0)).multiplyScalar(.5).addScalar(.3)
    const size = { oak: 1.35, fruit: .85, olive: .72, multi: .95, pot: .3 }[kind], per = kind === 'pot' ? 2 : tips.length > 260 ? 2 : 3
    for (const t of tips) cards(leaf, V(t.x + (r() - .5) * size * .5, t.y + (r() - .35) * size * .4, t.z + (r() - .5) * size * .5), size, c, s, r, per)
  }
  const out = { wood: wood.p.length ? geo(wood) : null, leaf: geo(leaf), look }
  shapes.set(key, out)
  return out
}
// items: {kind, x, y, z, s, ry, sy}
export function plantAll(items, parent) {
  const bins = new Map()
  items.forEach((it, i) => { const v = ['oak', 'fruit', 'olive', 'multi'].includes(it.kind) ? i % 2 : 0, k = it.kind + '|' + v; (bins.get(k) ?? bins.set(k, []).get(k)).push(it) })
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3()
  for (const [k, list] of bins) {
    const [kind, v] = k.split('|'), g = plant(kind, +v)
    for (const [geoPart, material] of [[g.wood, mat('@bark#6d5a45')], [g.leaf, leafCard(g.look)]]) {
      if (!geoPart) continue
      const im = new THREE.InstancedMesh(geoPart, material, list.length)
      list.forEach((it, i) => im.setMatrixAt(i, m.compose(p.set(it.x, it.y ?? 0, it.z), q.setFromEuler(e.set(0, it.ry ?? i * 2.4, 0)), s.set((it.s ?? 1) * (it.sx ?? 1), (it.s ?? 1) * (it.sy ?? 1), (it.s ?? 1) * (it.sx ?? 1)))))
      im.castShadow = im.receiveShadow = true; im.userData.shared = true; im.userData.plant = true
      im.computeBoundingSphere(); parent.add(im)
    }
  }
}
// Short lawn blades. free(x,z) says whether the cell is open grass.
let bladeGeo, bladeMat
export function lawn(parent, { count, radius, cx = 0, cz = 0, free, tint = ['#5d7a22', '#8aa53a'] }) {
  if (!bladeGeo) {
    const r = rng(9), P = [], N = [], C = []
    for (let i = 0; i < 9; i++) {
      const a = r() * 6.28, d = r() * .13, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .05 + r() * .06, t = r() * 6.28, w = .0055, lx = (r() - .5) * .06, lz = (r() - .5) * .06, ux = Math.cos(t) * w, uz = Math.sin(t) * w
      P.push(x - ux, 0, z - uz, x + ux, 0, z + uz, x + lx, h, z + lz)
      for (const c of [.45, .45, 1.15]) { N.push(lx * 2, 1, lz * 2); C.push(c, c, c) }
    }
    bladeGeo = new THREE.BufferGeometry(); bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bladeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); bladeGeo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3))
    bladeMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .85 })
    bladeMat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;') }
  }
  const r = rng(5), spots = []
  for (let i = 0; i < count * 2 && spots.length < count; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * radius, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (free(x, z)) spots.push([x, z, d / radius]) }
  const im = new THREE.InstancedMesh(bladeGeo, bladeMat, spots.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), a = new THREE.Color(tint[0]), b = new THREE.Color(tint[1]), c = new THREE.Color()
  spots.forEach(([x, z, d], i) => { const k = (1.1 + r() * .7) * (1 - .55 * d * d); im.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0, z), q.setFromEuler(e.set(0, r() * 6.28, 0)), new THREE.Vector3(k, k * (.8 + r() * .5), k))); im.setColorAt(i, c.copy(a).lerp(b, r())) })
  im.receiveShadow = true; im.castShadow = false; im.userData.shared = true; im.frustumCulled = false
  parent.add(im)
}
// Flower beds of the catalogue: kind = mixed | grass | lavender | white | rosebud ...
export function beds(list, parent, alive, light) {
  const r = rng(31), grass = [], shrub = [], small = [], around = (b, k) => [b.x + (r() - .5) * b.r * k, b.z + (r() - .5) * b.r * k]
  for (const b of list) {
    const n = light ? 1 : 2
    if (b.kind === 'grass') for (let i = 0; i < n + 1; i++) { const [x, z] = around(b, 1.5); grass.push({ x, z, h: b.h * (.75 + r() * .5), sx: 1.15, ry: r() * 6 }) }
    else if (b.kind === 'lavender') for (let i = 0; i < 3; i++) { const [x, z] = around(b, 1.2); small.push({ kind: 'lavender', x, z, s: .5 + b.r * .25, sy: 1.1 + b.h * .5 }) }
    else {
      for (let i = 0; i < n; i++) { const [x, z] = around(b, 1.3); shrub.push({ x, z, h: Math.min(.85, b.h * (.6 + r() * .35)), sx: .95, ry: r() * 6 }) }
      const [x, z] = around(b, 1.5); small.push({ kind: 'flowers', x, z, s: .36 + r() * .2, sy: .9 })
      if (r() > .5) { const [u, v] = around(b, 1.8); grass.push({ x: u, z: v, h: .4 + r() * .3, ry: r() * 6 }) }
    }
  }
  plantAll(small, parent)
  return Promise.all([scatterKinds('grass_medium_01', grass, parent, alive), scatterKinds('shrub_03', shrub, parent, alive)])
}
export function dropNature() { for (const s of shapes.values()) { s.wood?.dispose(); s.leaf.dispose() } for (const m of cache.values()) { m.map.dispose(); m.dispose() } shapes.clear(); cache.clear(); bladeGeo?.dispose(); bladeGeo = null }
