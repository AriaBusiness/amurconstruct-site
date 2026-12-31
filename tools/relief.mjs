// Generated relief maps (no photo source): metal roof tile, clay tile, porcelain grid, water, bark, standing seam.
// Run: node tools/relief.mjs   (needs ffmpeg in PATH)
import { spawnSync } from 'node:child_process'
const N = 1024, out = 'public/assets/tex'
const save = (name, buf, w, h, q = 86) => {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-i', '-', '-c:v', 'libwebp', '-quality', String(q), `${out}/${name}.webp`], { input: buf })
  if (r.status) throw Error(String(r.stderr))
}
function normalMap(name, height, strength, size = N) {
  const buf = Buffer.alloc(size * size * 3), f = (x, y) => height(((x + size) % size) / size, ((y + size) % size) / size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (f(x + 1, y) - f(x - 1, y)) * strength * size / 512, dy = (f(x, y + 1) - f(x, y - 1)) * strength * size / 512
    const l = Math.hypot(dx, dy, 1), i = (y * size + x) * 3
    buf[i] = 127.5 - 127.5 * dx / l; buf[i + 1] = 127.5 + 127.5 * dy / l; buf[i + 2] = 127.5 + 127.5 / l
  }
  save(name, buf, size, size)
}
const fr = v => v - Math.floor(v), ss = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v) }
// Metal tile: rounded waves across, a step every row (v grows down the slope).
normalMap('metaltile-n', (u, v) => { const w = Math.cos(u * 6 * 2 * Math.PI) * .5 + .5, r = fr(v * 4); return Math.pow(w, .6) * .5 + r * .28 + (r > .94 ? .1 : 0) }, 14)
// Clay tiles: half round caps and valleys with overlapping courses.
normalMap('clay-n', (u, v) => { const k = fr(u * 8) * 2 - 1, r = fr(v * 5); return Math.sqrt(Math.max(0, 1 - k * k)) * (.62 + .12 * r) + r * .22 + .05 * Math.sin(Math.floor(u * 8) * 5.1 + Math.floor(v * 5) * 3.7) * r }, 12)
const groove = (u, n, w) => ss(0, w, Math.min(fr(u * n), 1 - fr(u * n)))
normalMap('grid-n', (u, v) => Math.min(groove(u, 2, .007), groove(v, 2, .007)) * .35, 5)
normalMap('pooltile-n', (u, v) => Math.min(groove(u, 16, .06), groove(v, 16, .06)) * .35, 5)
const waves = Array.from({ length: 26 }, (_, i) => { const a = i * 2.399, k = 2 + (i * 7) % 11; return [Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k), i * 1.7, 1 / (1 + k * .35)] })
normalMap('water-n', (u, v) => waves.reduce((s, [a, b, p, m]) => s + Math.sin((a * u + b * v) * 2 * Math.PI + p) * m, 0) * .1, 6, 512)
// Tone maps for generated sets
const h2 = (a, b) => fr(Math.sin(a * 127.1 + b * 311.7) * 43758.5453)
function tone(name, f, size = 512) { const b = Buffer.alloc(size * size * 3); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const c = f(x / size, y / size); for (let k = 0; k < 3; k++) b[(y * size + x) * 3 + k] = Math.max(0, Math.min(255, c[k] ?? c[0])) } save(name, b, size, size, 80) }
const smooth = (u, v, n) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = ss(0, 1, x - i), b = ss(0, 1, y - j), g = (p, q) => h2((p + n) % n, (q + n) % n); return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b }
const fbm = (u, v, n, o = 4) => { let s = 0, m = .5; for (let i = 0; i < o; i++) { s += smooth(u, v, n) * m; n *= 2; m /= 2 } return s }
tone('grid-d', (u, v) => { const l = Math.min(groove(u, 2, .006), groove(v, 2, .006)), t = 206 + 14 * (h2(Math.floor(u * 2), Math.floor(v * 2)) - .5) + 26 * (fbm(u, v, 4) - .5); const c = t * (.72 + .28 * l); return [c, c * .985, c * .955] })
tone('pooltile-d', (u, v) => { const l = Math.min(groove(u, 16, .05), groove(v, 16, .05)), t = .8 + .35 * h2(Math.floor(u * 16), Math.floor(v * 16)); return l > .5 ? [86 * t, 176 * t, 200 * t] : [214, 226, 226] })
tone('bark-d', (u, v) => { const r = fbm(u, v * .5, 16, 4), s = Math.abs(Math.sin((u * 14 + fbm(u, v, 6) * 3) * Math.PI)); const c = 60 + 70 * r + 45 * s; return [c, c * .86, c * .7] })
normalMap('bark-n', (u, v) => .5 * Math.abs(Math.sin((u * 14 + fbm(u, v, 6) * 3) * Math.PI)) + fbm(u, v, 24, 3) * .4, 9, 512)
// Fabric weave for upholstery and curtains
normalMap('fabric-n', (u, v) => .5 * Math.abs(Math.sin(u * 64 * Math.PI)) * Math.abs(Math.cos(v * 32 * Math.PI)) + .5 * Math.abs(Math.sin(v * 64 * Math.PI)) * Math.abs(Math.cos(u * 32 * Math.PI)) + fbm(u, v, 32, 2) * .25, 3, 512)
// The shingle photo has a ridge along its top edge: keep only the field.
const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', 'raw/ph/tex/roof_slates_03/diff.jpg', '-vf', 'crop=iw:ih*0.76:0:ih*0.1,scale=1024:1024', '-c:v', 'libwebp', '-quality', '80', `${out}/shingles-d.webp`])
for (const [a, b] of [['nor', 'n'], ['rough', 'r']]) spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', `raw/ph/tex/roof_slates_03/${a}.jpg`, '-vf', 'crop=iw:ih*0.76:0:ih*0.1,scale=1024:1024', '-c:v', 'libwebp', '-quality', '82', `${out}/shingles-${b}.webp`])
console.log('relief ok', r.status)
