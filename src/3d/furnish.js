// Room furniture. Local frame of a room: -z = window wall, +z = door wall, x = along the facade.
import { THREE, box as B0, rbox as RB, cyl, ball, mat, mesh, scatter, waterMat, glassMat, rng } from './kit.js'
import { bathLook } from './skins.js'
import { car } from './car.js'

const fronts = ['#ebe7de', '#3a3d42', '@timber#a9794b'], tops = ['@porcelain#d8d3ca', '@marble#efece6', '#2b2e33']
const chrome = { metal: .9, rough: .2 }, dark = { metal: .5, rough: .4 }
let arts = new Map()
function artTexture(n) {
  if (arts.has(n)) return arts.get(n)
  const c = document.createElement('canvas'); c.width = 384; c.height = 288
  const x = c.getContext('2d'), r = rng(n * 97 + 13), p = [['#ece5d8', '#c4976b', '#6d7f74', '#2e3a3f'], ['#f0ebe2', '#cda48f', '#8b9ba5', '#3d4a52'], ['#e9e4da', '#a9b59c', '#cbb48d', '#565c52']][n % 3]
  x.fillStyle = p[0]; x.fillRect(0, 0, 384, 288)
  // Layered hills
  for (let k = 0; k < 4; k++) { x.globalAlpha = .82; x.fillStyle = p[1 + k % 3]; const y = 120 + k * 42; x.beginPath(); x.moveTo(0, 288); x.lineTo(0, y + r() * 40); x.bezierCurveTo(90, y - 60 - r() * 30, 170, y + 50 * r(), 250, y - 20 - r() * 30); x.bezierCurveTo(310, y - 40, 350, y + 20, 384, y); x.lineTo(384, 288); x.fill() }
  x.globalAlpha = 1; x.fillStyle = p[1]; x.beginPath(); x.arc(270 - n * 40, 62, 22, 0, 7); x.fill()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: .9 }); arts.set(n, m)
  return m
}
export function furnish(root, lay, o) {
  const opt = o.house.opt || {}, walk = !!o.walk, light = !!o.light, W = lay.w, D = lay.d
  const kt = opt.kitchenTone ?? 0, front = fronts[kt], top = tops[kt === 1 ? 1 : opt.finishLevel === 2 ? 1 : kt === 2 ? 2 : 0], wood = '@timber#9a6f47', fine = (opt.finishLevel ?? 1)
  const cloth = ['@fabric#8f9398', '@fabric#a79f92', '@fabric#cfc4b1'][fine], bedding = ['#dfe3e6', '#ebe7df', '#efe9de'][fine]
  const glb = {}, put = (id, x, z, ry = 0, s = 1, y = 0) => (glb[id] ??= []).push({ g: cur, x, y, z, ry, s })
  let cur = root
  const cap = h => walk || light ? h : Math.min(h, 1.0)
  const box = (w, h, d, look, x, y, z, q) => y > 1.0 && !walk && !light ? null : B0(w, Math.max(.004, cap(y + h) - y), d, look, x, y, z, cur, q)
  const r = (w, h, d, k, look, x, y, z, q) => y > 1.0 && !walk && !light ? null : light ? B0(w, h, d, look, x, y, z, cur, q) : RB(w, h, d, k, look, x, y, z, cur, q)
  const c = (rad, h, look, x, y, z, q, seg, r2) => y > 1.0 && !walk && !light ? null : cyl(rad, h, look, x, y, z, cur, q, light ? 10 : seg, r2)
  const inside = (x, z, ry, f) => { const g = new THREE.Group(), was = cur; g.position.set(x, 0, z); g.rotation.y = ry; was.add(g); cur = g; f(); cur = was }
  const art = (x, y, z, ry, w, h, n) => { if (!walk) return; inside(x, z, ry, () => { B0(w + .06, h + .06, .03, '#23262a', 0, y - h / 2 - .03, 0, cur, { rough: .5 }); const p = mesh(new THREE.PlaneGeometry(w, h), artTexture(n), cur, false); p.position.set(0, y, .017) }) }
  const lampStand = (x, z) => { c(.15, .02, '#2a2d31', x, 0, z, dark, 20); c(.012, 1.42, '#2a2d31', x, .02, z, dark, 8); c(.2, .28, '#f1e6d2', x, 1.42, z, { emissive: '#ffdca6', ei: .55, glow: 2.2, rough: 1 }, 24, .15) }
  const chair = (x, z, ry, look = wood) => inside(x, z, ry, () => { r(.45, .05, .45, .02, cloth, 0, .44, 0); r(.44, .4, .04, .02, look, 0, .52, -.21); for (const a of [-.19, .19]) for (const b of [-.19, .19]) c(.016, .44, look, a, 0, b, null, 8) })
  const sofa = (x, z, ry, len) => inside(x, z, ry, () => {
    r(len, .3, .94, .05, cloth, 0, .12, 0); r(len, .46, .2, .08, cloth, 0, .4, -.37)
    for (const s of [-1, 1]) r(.18, .5, .94, .07, cloth, s * (len / 2 - .09), .12, 0)
    const n = len > 2.2 ? 3 : 2, w = (len - .36) / n
    for (let k = 0; k < n; k++) { r(w - .02, .16, .7, .06, cloth, -len / 2 + .18 + w * (k + .5), .4, .09); const b = r(w - .04, .4, .16, .07, cloth, -len / 2 + .18 + w * (k + .5), .5, -.22); if (b) b.rotation.x = -.16 }
    for (const [s, l] of [[-1, '@fabric#b98f5c'], [1, '@fabric#e8e0d0']]) { const p = r(.42, .4, .13, .06, l, s * (len / 2 - .42), .56, -.06); if (p) { p.rotation.x = -.3; p.rotation.y = s * -.25 } }
  })
  const table = (x, z, w, d, look, ry = 0) => inside(x, z, ry, () => { r(w, .045, d, .015, look, 0, .715, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) c(.026, .715, '#2a2d31', a * (w / 2 - .1), 0, b * (d / 2 - .1), dark, 10) })
  const dining = (x, z, n = 3, ry = 0, lamps = true) => inside(x, z, ry, () => {
    const w = n * .62 + .25; table(0, 0, w, .92, fine === 2 ? '@marble#efece6' : wood)
    for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * .64; chair(u, -.72, 0); chair(u, .72, Math.PI) }
    c(.09, .2, '#ddd5c4', 0, .76, 0, { rough: .7 }, 18, .07)
    if (walk && lamps) for (let i = 0; i < (n > 2 ? 2 : 1); i++) put('modern_ceiling_lamp_01', n > 2 ? (i - .5) * .9 : 0, 0, 0, 1, 1.62)
  })
  const doorX = q => q.doorAxis == null ? 0 : (q.doorAxis - lay.left - (q.x + q.w / 2)) * (q.row ? -1 : 1)

  for (const q of lay.rooms) {
    if (o.room != null && q.index !== o.room && !(q.row === 2)) continue
    if (o.room != null && q.row === 2 && q.index !== o.room) continue
    const a = (q.turn?.w ?? q.w) - .16, b = (q.turn?.d ?? q.d) - .16, l = -a / 2, R = a / 2, w0 = -b / 2, f = b / 2, k = q.code, dx = doorX(q), side = q.x < .01 || q.outer < 0 ? 1 : q.x + q.w > W - .01 ? -1 : (q.index % 2 ? 1 : -1)
    // side: +1 = the right wall is internal (outer wall is on the left) in world x; flip for the front row.
    const S = q.row ? -side : side, wide = q.wide || (q.openings || []).some(t => t[2] < .3 && !t[4])
    // A turned wing has its own centre and direction.
    const [x0, z0, r0] = q.turn ? [q.turn.cx, q.turn.cz - D / 2, Math.PI + q.turn.angle] : [q.x + q.w / 2 - W / 2, q.z + q.d / 2 - D / 2, q.row === 1 ? Math.PI : 0]
    inside(x0, z0, r0, () => {
      if (k === 'b') {
        const across = a >= 3.35 && b >= 3, bw = a < 2.5 ? 1.2 : 1.6
        const bed = () => {
          r(bw + (across ? 1.1 : .5), 1.05, .09, .04, fine === 2 ? '@fabric#cbbfae' : opt.wallTone === 4 ? wood : '@fabric#a9a294', 0, .12, .05)
          r(bw + .08, .24, 2.08, .03, '@timber#7b5b3f', 0, .1, 1.13); r(bw, .22, 2.0, .07, '#f5f3ee', 0, .34, 1.13); r(bw + .08, .1, 1.42, .05, '@fabric' + bedding, 0, .53, 1.42); r(bw + .1, .035, .56, .015, ['@fabric#7d8b98', '@fabric#8a7458', '@fabric#5f6d5c'][fine], 0, .625, 1.72)
          for (const s of [-1, 1]) { const p = r(bw * .44, .17, .42, .08, '#fcfbf8', s * bw * .235, .56, .42); if (p) p.rotation.x = .2; const t = r(bw * .3, .15, .3, .06, ['@fabric#8c9aa6', '@fabric#b49a7c', '@fabric#a8763f'][fine], s * bw * .2, .62, .66); if (t) t.rotation.x = .3 }
          for (const s of [-1, 1]) { const u = s * (bw / 2 + .32); if (!across && Math.abs(u) + .2 > a / 2) continue; r(.42, .42, .38, .015, kt === 1 ? '#3a3d42' : wood, u, .04, .24); c(.055, .22, '#d9d2c3', u, .46, .24, { rough: .6 }, 16, .04); c(.14, .18, '#f3e8d3', u, .67, .24, { emissive: '#ffd9a0', ei: .7, glow: 2.6, rough: 1 }, 20, .1) }
          if (walk && across) art(0, 1.72, .012, 0, bw * .72, .55, q.index) // otherwise the window is behind the bed
        }
        r(across ? 2.3 : a * .86, .012, across ? bw + 1.2 : 1.5, .005, '@fabric#cfc6b6', across ? S * (R - 1.6) : 0, .002, across ? -.1 : w0 + 1.7)
        if (across) inside(S * (R - .02), Math.min(-.1, f - bw / 2 - 1.05), -S * Math.PI / 2, bed); else inside(0, w0 + (wide ? .32 : .04), 0, bed)
        // Wardrobe on the wall opposite the bed, clear of the door.
        const wl = Math.min(b - 1.35, 2.4), wx = across ? -S * (R - .31) : null
        if (across && wl > .9 && a > 3.6) { const zc = f - wl / 2 - .08; if (Math.abs(dx - wx) > .85) { box(.6, 2.35, wl, front, wx, 0, zc); for (let i = 1; i < Math.round(wl / .55); i++) box(.008, 2.25, .008, '#77736a', wx + S * .302, .05, zc - wl / 2 + i * wl / Math.round(wl / .55)); for (let i = 0; i < Math.round(wl / .55); i++) box(.018, .32, .014, '#2a2d31', wx + S * .31, .95, zc - wl / 2 + (i + .5 + (i % 2 ? -.38 : .38)) * wl / Math.round(wl / .55), dark) } else r(.42, .74, 1.1, .02, wood, wx - S * .1, .05, w0 + 1) }
        if (a > 4.3 && fine) put('modern_arm_chair_01', -S * (R - .75), w0 + .95, S * 2.3, 1)
        if (a > 3 && !light) put(q.index % 2 ? 'potted_plant_01' : 'potted_plant_02', -S * (R - .42), w0 + .42, q.index, .85)
      } else if (k === 'l') {
        // m: the television stands on the other side when the usual wall has a window or is open.
        const big = a > 6.1, m = q.flip ? -1 : 1, tx = l + .02, z0 = big ? -.05 : Math.max(-.1, 0), sx = big ? Math.min(l + 3.55, R - 3.05) : Math.min(R - .62, l + 3.7), len = Math.min(2.5, b * .62)
        const fire = opt.fire, span = Math.min(2.5, b * .62)
        box(.4, .34, Math.min(2.3, b * .55), kt === 1 ? '#34373b' : wood, m * (tx + .2), .08, z0)
        if (fire || fine === 2) { box(.26, 2.94, span, fine === 2 ? '@marble#efece6' : '@stonewall#57544f', m * (tx + .13), 0, z0); box(.3, .5, 1.15, '#0f0f10', m * (tx + .13), .52, z0, { rough: .5 }); if (fire) { for (let i = 0; i < 9; i++) c(.05, .16 + .1 * ((i * 7) % 3), '#ff9b42', m * (tx + .24), .55, z0 - .42 + i * .105, { emissive: '#ff7a1f', ei: 4 }, 6, .004) } }
        box(.045, .74, 1.3, '#0b0c0d', m * (tx + (fire || fine === 2 ? .29 : .05)), 1.25, z0, { rough: .34, metal: .2 })
        r(big ? 3 : 2.6, .012, Math.min(2.5, b * .66), .005, '@fabric' + ['#a8a69f', '#c9bfae', '#d6cbb9'][fine], m * (sx - 1.35), .002, z0)
        if (fine && !light) put('sofa_02', m * sx, z0, m * -Math.PI / 2, 1.22); else sofa(m * sx, z0, m * -Math.PI / 2, len)
        if (light) box(.6, .34, 1, wood, m * (sx - 1.4), 0, z0); else put('modern_coffee_table_01', m * (sx - 1.45), z0, Math.PI / 2, 1)
        if (b > 3.8 && a > 4.6) put('modern_arm_chair_01', m * (sx - 1.9), w0 + .95, m * .5, 1)
        lampStand(m * (sx + .05), big ? Math.min(z0 + 1.55, f - .45) : w0 + .45)
        if (big) { const n = b > 4.4 ? 4 : 3; dining(m * (R - Math.max(1.25, (a - 4.4) / 2)), z0, a > 8 ? n : 3, a > 7.8 ? 0 : Math.PI / 2, a > 8.9) }
        put('potted_plant_01', m * (l + .5), w0 + .5, 1, 1.15); if (a > 5) put('potted_plant_02', m * (R - .45), w0 + .48, 2, 1)
        // The turned wing is open towards the hallway, so there is no wall for these two pictures.
        if (!q.turn) {
          if (!q.side) art(m * (R - .015), 1.62, z0 + (big ? 0 : .2), m * -Math.PI / 2, 1.3, .86, 1)
          art(Math.abs(dx) > 1.6 ? 0 : dx > 0 ? l + a * .2 : R - a * .2, 1.65, f - .015, Math.PI, .95, .7, 2)
        }
      } else if (k === 'k') {
        // Units along the inner side wall, tall column by the door.
        const x = S * (R - .31), n = Math.max(3, Math.floor((b - .75) / .6)), L = n * .6, z1 = w0 + .06, zc = z1 + L / 2, fx = x - S * .305
        box(.52, .1, L, '#1d1f22', x + S * .03, 0, zc); box(.6, .77, L, front, x, .1, zc); box(.63, .035, L, top, x - S * .01, .87, zc, { rough: .28 })
        for (let i = 1; i < n; i++) box(.004, .75, .006, '#6d6a63', fx, .11, z1 + i * .6)
        for (let i = 0; i < n; i++) box(.012, .012, .34, kt === 1 ? '#b99a68' : '#2a2d31', fx - S * .008, .8, z1 + (i + .5) * .6, dark)
        const tz = z1 + L + .31
        if (tz + .3 < f) { box(.61, 2.25, .6, front, x, 0, tz); box(.02, .56, .54, '#101214', fx - S * .004, .85, tz, { rough: .12, metal: .4 }); box(.02, .38, .54, '#101214', fx - S * .004, 1.46, tz, { rough: .12, metal: .4 }) }
        box(.012, .6, L, fine === 2 ? '@marble#efece6' : '@porcelain#e4e0d8', S * (R - .006), .905, zc, { rough: .25 })
        if (walk || light) { box(.34, .7, L, front, S * (R - .17), 1.5, zc); if (walk) box(.02, .012, L - .1, '#ffe7c0', S * (R - .3), 1.488, zc, { emissive: '#ffd9a0', ei: 2.4 }) }
        box(.48, .008, .56, '#0c0d0e', x, .906, zc + .3, { rough: .08, metal: .3 }); box(.42, .012, .5, '#b9bdc0', x, .902, z1 + .9, chrome); c(.013, .3, '#c9ccd0', x + S * .22, .91, z1 + .9, chrome, 10); box(.2, .018, .022, '#c9ccd0', x + S * .12, 1.2, z1 + .9, chrome)
        c(.05, .2, '#8d7a5e', x + S * .12, .905, zc - .5, { rough: .5 }, 14, .04); r(.3, .02, .22, .005, wood, x, .906, zc + .95)
        if (a > 3.5 && b > 3.3) { const ix = x - S * 1.75, il = Math.min(2.1, b - 1.6); if (a > 4.4 || !lay.rooms.some(t => t.code === 'l' && t.w > 6.1)) dining(Math.max(l + .95, Math.min(R - .95, ix - S * .1)), -.05, Math.max(2, Math.min(3, Math.floor(il / .62))), Math.PI / 2); else { box(.86, .8, il, front, ix, .08, 0); box(.98, .04, il + .16, top, ix, .88, 0, { rough: .28 }) } }
        if (a > 2.8) put('potted_plant_02', -S * (R - .4), w0 + .42, 2, .9)
      } else if (k === 'h') {
        const tile = bathLook[opt.bathTone ?? 0], th = walk ? 2.3 : light ? 0 : .98, wd = opt.bathTone === 1 ? '#2b2e33' : wood, x = S * (R - .01)
        if (th) { for (const s of [-1, 1]) box(.012, th, b, tile, s * (R - .006), 0, 0, { rough: .3 }); for (const s of [-1, 1]) { const w1 = (a - .98) / 2; if (w1 > .05) box(w1, th, .012, tile, s * (a / 2 - w1 / 2), 0, f - .006, { rough: .3 }) } }
        const wet = Math.min(1, b * .34), vz = Math.min(w0 + wet + .85, f - 1.1), L = Math.min(1.1, b * .32)
        if (fine === 2 && a > 1.75) { r(Math.min(1.7, a - .1), .56, .74, .2, '#fbfaf7', 0, 0, w0 + .44, { rough: .14 }); c(.012, .85, '#c9ccd0', -S * (R - .25), 0, w0 + .95, chrome, 8) } else { box(a, .035, wet, tile, 0, .001, w0 + wet / 2, { rough: .4 }); if (walk || light) { const g = box(a * .62, 2, .01, '#dfeceb', -S * a * .19, .04, w0 + wet, { opacity: .16, rough: .03 }); if (g) g.castShadow = false; c(.13, .015, '#c9ccd0', S * (R - .4), 2.08, w0 + .42, chrome, 24); box(.36, .02, .02, '#c9ccd0', S * (R - .2), 2.1, w0 + .42, chrome) } else B0(a * .62, .95, .01, '#dfeceb', -S * a * .19, .04, w0 + wet, cur, { opacity: .3, rough: .03 }) }
        r(.46, .42, L, .015, wd, S * (R - .24), .42, vz); box(.48, .03, L + .03, opt.bathTone === 1 ? '@marble#efece6' : '@porcelain#e6e2da', S * (R - .25), .84, vz, { rough: .2 }); r(.34, .12, .46, .055, '#ffffff', S * (R - .25), .87, vz, { rough: .12 }); c(.012, .24, '#c9ccd0', S * (R - .06), .87, vz, chrome, 10)
        if (walk) { const m = B0(.012, .85, L * .86, '#dfe4e6', S * (R - .03), 1.12, vz, cur, { metal: .95, rough: .3, mirror: true }); m.castShadow = false; B0(.008, .91, L * .86 + .06, '#fff3dc', S * (R - .018), 1.09, vz, cur, { emissive: '#ffe9c6', ei: 2.4 }).castShadow = false }
        const tz2 = Math.min(vz + L / 2 + .55, f - .42)
        if (tz2 - vz > L / 2 + .3) { r(.54, .34, .37, .12, '#ffffff', S * (R - .3), .22, tz2, { rough: .12 }); box(.03, .2, .28, '#dcdedc', S * (R - .02), .95, tz2, { rough: .3 }) }
        box(.03, .8, .46, '#c9ccd0', -S * (R - .04), .95, vz, chrome); r(.05, .5, .4, .02, '@fabric#efe9df', -S * (R - .08), 1.05, vz)
      } else if (k === 'o') {
        const x = S * (R - .36), L = Math.min(1.7, b * .55), zc = w0 + .5 + L / 2
        inside(x, zc, 0, () => { r(.68, .04, L, .01, wood, 0, .71, 0); for (const s of [-1, 1]) box(.62, .71, .03, '#2a2d31', 0, 0, s * (L / 2 - .06), dark); box(.03, .36, .6, '#0d0e0f', S * .16, .9, 0, { rough: .15, metal: .4 }); box(.16, .012, .2, '#2a2d31', S * .16, .752, 0, dark); box(.12, .014, .4, '#d9dadb', -S * .12, .752, 0) })
        inside(x - S * .72, zc, S * Math.PI / 2, () => { r(.5, .08, .48, .03, '@fabric#5d6660', 0, .44, 0); r(.46, .56, .06, .03, '@fabric#5d6660', 0, .58, -.23); c(.03, .4, '#2a2d31', 0, .06, 0, dark, 10); for (let i = 0; i < 5; i++) { const p = box(.3, .03, .05, '#2a2d31', Math.cos(i * 1.257) * .15, .03, Math.sin(i * 1.257) * .15, dark); if (p) p.rotation.y = -i * 1.257 } })
        const bl = Math.min(b - 1.2, 1.9)
        if (bl > .8 && Math.abs(-S * (R - .17) - dx) > .7) { const bx = -S * (R - .17), bz = f - bl / 2 - .1; for (let j = 0; j < 6; j++) box(.3, .025, bl, wood, bx, .1 + j * .4, bz); for (const s of [-1, 1]) box(.3, 2.13, .025, wood, bx, .02, bz + s * bl / 2); const rr = rng(q.index + 7); for (let j = 0; j < 5; j++) { let z = bz - bl / 2 + .06; while (z < bz + bl / 2 - .15) { const t = .022 + rr() * .028, hh = .2 + rr() * .1; if (rr() > .16) box(.19, hh, t, ['#6d5140', '#2f4858', '#b8a07e', '#5b5b58', '#8a3d2f', '#d8cfbd'][Math.floor(rr() * 6)], bx - S * -.03, .125 + j * .4, z); z += t + .004 } } }
        if (a > 3.4 && b > 3.2) { r(1.7, .012, 1.7, .005, '@fabric#c9bfae', -S * .7, .002, w0 + 1.25); put('modern_arm_chair_01', -S * (R - .85), w0 + 1, S * 1.4, 1) }
        put('potted_plant_01', S * (R - .4), Math.min(f - .5, zc + L / 2 + .6), 0, .9); art(S * (R - .015), 1.65, zc + .1, -S * Math.PI / 2, 1, .7, 0)
      } else if (k === 'e') {
        const L = Math.min(b - 1.5, 1.9), x = S * (R - .28)
        if (L > .8) { box(.54, 2.3, L, front, x, 0, f - .55 - L / 2 > w0 + 1 ? w0 + 1.05 + L / 2 : 0); for (let i = 1; i < 3; i++) box(.006, 2.2, .008, '#77736a', x - S * .272, .05, w0 + 1.05 + i * L / 3) }
        r(.36, .07, 1, .03, cloth, -S * (R - .2), .42, w0 + 1.5); for (const s of [-1, 1]) box(.32, .42, .04, wood, -S * (R - .2), 0, w0 + 1.5 + s * .44)
        if (walk) { const m = B0(.012, 1.5, .6, '#dfe4e6', -S * (R - .02), .6, w0 + 2.4 < f - .3 ? w0 + 2.45 : w0 + 1.5, cur, { metal: .95, rough: .3, mirror: true }); m.castShadow = false }
        r(Math.min(1.1, a - .3), .012, .7, .004, '@fabric#6b655b', 0, .002, w0 + .55)
      } else if (k === 'w') {
        const L = Math.min(a - .1, 2.6), z = w0 + .33
        for (const [i, lbl] of [[0, 1], [1, 0]]) { const x = -L / 2 + .33 + i * .64; r(.6, .85, .6, .02, '#f4f4f2', x, 0, z, { rough: .25 }); inside(x, z + .3, 0, () => { const p = c(.19, .02, '#33383c', 0, 0, 0, { rough: .1, metal: .5 }, 28); if (p) { p.rotation.x = Math.PI / 2; p.position.set(0, .46, .005) } }) }
        if (L > 1.9) { box(L - 1.32, .85, .58, front, L / 2 - (L - 1.32) / 2, 0, z); r(.44, .02, .36, .01, '#c9ccd0', L / 2 - .4, .888, z, chrome) }
        box(L, .035, .62, top, 0, .86, z, { rough: .3 }); if (!wide && a > 2.8) for (const y of [1.45, 1.8]) box(a * .2, .03, .3, wood, -a / 2 + a * .1, y, z - .1)
        r(.42, .5, .34, .05, '@fabric#cbb995', S * (R - .35), 0, f - .5)
      } else if (k === 't') {
        const z = w0 + .3
        r(.46, .78, .36, .03, '#f1f1ef', l + .5, 1.05, w0 + .2, { rough: .3 }); box(.2, .05, .01, '#1e2327', l + .5, 1.2, w0 + .385); c(.29, 1.4, '#e9eaea', l + 1.15, .1, z + .05, { rough: .35, metal: .3 }, 28)
        for (const [i, col] of [[0, '#b5442f'], [1, '#3e6fa3'], [2, '#b98b4a']]) c(.018, walk ? 2.8 : 1, col, l + .4 + i * .1, 0, w0 + .06, { metal: .5, rough: .4 }, 8)
        box(.5, .65, .12, '#dcdedd', Math.min(R - .4, l + 1.95), 1.1, w0 + .07, { rough: .4 }); for (let i = 0; i < 3; i++) c(.07, .32, i ? '#e8eef2' : '#4b86b8', Math.min(R - .25, l + 1.8) + i * .17, .7, w0 + .12, { rough: .2 }, 16)
      } else if (k === 'c') {
        const z = w0 + .16, n = Math.floor((a - .2) / .42)
        for (let i = 0; i <= n; i++) box(.03, 2.1, .32, wood, l + .1 + i * .42, 0, z); for (let j = 0; j < 7; j++) box(n * .42, .02, .32, wood, l + .1 + n * .21, .05 + j * .33, z)
        for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) for (let t = 0; t < 3; t++) { if ((i * 5 + j * 3 + t) % 7 === 0) continue; const p = c(.037, .24, ['#25331f', '#3a1f22', '#1f2a24'][(i + t) % 3], 0, 0, 0, { rough: .1, metal: .1 }, 10); if (p) { p.rotation.x = Math.PI / 2; p.position.set(l + .19 + i * .42 + t * .1, .115 + j * .33, z + .03) } }
        c(.34, .85, '@timber#7a5434', S * (R - .75), 0, f - .9, null, 26, .3); c(.44, .035, wood, S * (R - .75), .85, f - .9, null, 30)
        for (const s of [-1, 1]) { c(.035, .1, '#e9f0f0', S * (R - .75) + s * .14, .885, f - .9, { opacity: .35, rough: .02 }, 12) }
      } else if (k === 'g') {
        for (const s of [-1, 1]) { const x = s * (R - .24); if (s === Math.sign(dx) && a < 2.4) continue; for (let j = 0; j < 5; j++) box(.42, .025, b - .5, '#8c9093', x, .08 + j * .44, 0, { metal: .5, rough: .45 }); for (const e of [-1, 1]) box(.42, 1.95, .03, '#5d6266', x, 0, e * (b / 2 - .26), dark); const rr = rng(q.index + 3); for (let j = 0; j < 4; j++) for (let z = w0 + .5; z < f - .5; z += .5) if (rr() > .35) r(.32, .16 + rr() * .16, .34, .02, ['#c9b48e', '#d9d4c8', '#7c8a86', '#b58b63'][Math.floor(rr() * 4)], x, .1 + j * .44, z) }
      } else if (k === 'a') {
        if (!light) car(cur, 0, 0, 0, walk || !walk); box(.4, 2, Math.min(2.4, b - 1), '#5f666b', -S * (R - .22), 0, 0, dark)
      } else if (k === 'p') {
        const [pl, pw] = (o.pool?.size || '8x4').split('x').map(Number), L = Math.min(pl, a - 2.2), P = Math.min(pw, b - 2), deck = fine === 2 ? '@travertine#e3d5bb' : '@porcelain#d5cfc4', dep = 1.35
        for (const s of [-1, 1]) box((a - L) / 2, .02, b, deck, s * (a + L) / 4, -.02, 0, { rough: .35 }); for (const s of [-1, 1]) box(L, .02, (b - P) / 2, deck, 0, -.02, s * (b + P) / 4, { rough: .35 })
        B0(L, .03, P, '@poolTile', 0, -dep - .03, 0, cur); for (const s of [-1, 1]) { B0(L, dep, .04, '@poolTile', 0, -dep, s * P / 2, cur); B0(.04, dep, P, '@poolTile', s * L / 2, -dep, 0, cur) }
        const wm = mesh(new THREE.BoxGeometry(L, .02, P), waterMat('#3aa0b8', .55), cur, false); wm.position.y = -.1
        if (o.pool?.shape === 'jacuzzi') { c(.95, .5, deck, R - 1.05, 0, f - 1.05, null, 32); const j = mesh(new THREE.CylinderGeometry(.8, .8, .02, 32), waterMat('#3aa0b8', .55), cur, false); j.position.set(R - 1.05, .505, f - 1.05) }
        for (const s of [-1, 1]) inside(s * L * .22, w0 + .52, Math.PI / 2, () => { r(.62, .08, 1.3, .03, '#f1eee6', 0, .28, .25); const p = r(.62, .07, .66, .03, '#f1eee6', 0, .4, -.62); if (p) p.rotation.x = -.6; for (const u of [-.25, .25]) for (const v of [-.6, .8]) c(.018, .28, wood, u, 0, v, null, 8) })
        put('potted_plant_01', l + .5, w0 + .5, 0, 1.2); put('potted_plant_02', R - .5, w0 + .5, 0, 1.2)
      }
    })
  }
  // Curtains at the windows of living rooms, bedrooms and studies.
  if (walk && !(o.house.id === 'custom')) for (const q of lay.rooms) {
    if ((o.room != null && q.index !== o.room) || !'blo'.includes(q.code) || !q.openings) continue
    const dir = q.row ? 1 : -1, z0 = (q.row ? q.z + q.d : q.z) - D / 2 - dir * .19
    for (const [axis, span, b, t, door] of q.openings) {
      if (door || t - b < 1) continue
      const x = axis - lay.left - W / 2, top2 = Math.min(2.72, t + .16)
      const rod = cyl(.014, span + .9, '#2a2d31', x, top2 - (span + .9) / 2, z0, root, dark, 10); rod.rotation.z = Math.PI / 2
      for (const s of [-1, 1]) {
        const w = Math.min(.42, span * .24 + .1), g = new THREE.PlaneGeometry(w, top2 - .03, 40, 1), p = g.attributes.position
        for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) / w * 34 + s) * .035)
        g.computeVertexNormals(); const m = mesh(g, mat('@fabric#e9e2d3', { double: true, rough: 1 }), root); m.position.set(x + s * (span / 2 + .1), (top2 + .03) / 2, z0)
      }
    }
  }
  root.updateMatrixWorld(true)
  const v = new THREE.Vector3(), rq = new THREE.Quaternion(), inv = root.matrixWorld.clone().invert(), e = new THREE.Euler()
  for (const [id, items] of Object.entries(glb)) {
    const list = items.filter(i => !(i.y > 1 && !walk)).map(i => { v.set(i.x, i.y, i.z).applyMatrix4(i.g.matrixWorld).applyMatrix4(inv); i.g.getWorldQuaternion(rq); return { x: v.x, y: v.y, z: v.z, s: i.s, ry: i.ry + e.setFromQuaternion(rq, 'YXZ').y } })
    if (light && !/sofa|chair/.test(id)) continue
    scatter(id, list, root, () => !!root.parent)
  }
}
export { glassMat }
