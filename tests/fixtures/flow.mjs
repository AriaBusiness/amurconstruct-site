// Can a person walk through an apartment model? Ported from the circulation checks of the reference package.
//   doorsOf  every room is reached from the entrance and nothing stands in a doorway
//   flood    a 43 cm wide person gets from the entrance into every room between walls and furniture
import { parts, fitView } from '../../src/renovation/engine.js'
import { scaled, types } from '../../src/renovation/model.js'
import { bank } from '../../src/data/renovation.js'

export const designOf = (v, style) => Object.fromEntries((v.albums?.[style] || []).map(k => [bank[k].r, bank[k].ref || k]))
export const sceneOf = (p, k, style) => { const v = p.vs[k]; return parts({ rooms: scaled(p, v), room: -1, seed: `${p.id}/${k}`, style, level: v.level, design: designOf(v, style) }) }

export function graph(scene) {
  const seen = new Set([scene.entry.index]), direct = new Set([scene.entry.index]), { doors } = scene.circulation
  for (const n of seen) for (const side of doors[n]) for (const d of side) seen.add(d.j)
  // Rooms reached without walking through a bathroom, a bedroom or a balcony
  for (const n of direct) if (n === scene.entry.index || !['bath', 'bedroom', 'balcony'].includes(scene.rooms[n].type)) for (const side of doors[n]) for (const d of side) direct.add(d.j)
  return { lost: scene.rooms.flatMap((r, i) => seen.has(i) ? [] : [i]), through: scene.rooms.flatMap((r, i) => direct.has(i) ? [] : [i]) }
}
export function blockedDoors(scene) {
  const bad = [], tri = scene.groups[0]
  for (const { i, j, s, x, z, width } of scene.circulation.links) {
    const h = s % 2 === 0, margin = Math.min(.28, width / 2 - .065), depth = Math.min(.67, ...[i, j].map(n => (h ? scene.rooms[n].d : scene.rooms[n].w) - .163)), mx = h ? margin : depth, mz = h ? depth : margin
    for (let n = 0; n < tri.length; n += 30) {
      const xa = tri[n] - x, za = tri[n + 2] - z; if (Math.abs(xa) > depth + 2 || Math.abs(za) > depth + 2) continue
      if (Math.max(tri[n + 1], tri[n + 11], tri[n + 21]) < .071 || Math.min(tri[n + 1], tri[n + 11], tri[n + 21]) > 1.983) continue
      const xb = tri[n + 10] - x, zb = tri[n + 12] - z, xc = tri[n + 20] - x, zc = tri[n + 22] - z
      if (Math.min(xa, xb, xc) < mx && Math.min(za, zb, zc) < mz && Math.max(xa, xb, xc) > -mx && Math.max(za, zb, zc) > -mz) { bad.push([i, j, +width.toFixed(2)]); break }
    }
  }
  return bad
}
export function unreachable(scene) {
  const grid = .05, half = .214, minX = scene.l, minZ = scene.t, W = Math.ceil(scene.w / grid), D = Math.ceil(scene.d / grid), filled = new Uint8Array(W * D), stack = new Uint32Array(W * D), target = new Uint8Array(W * D)
  const cx = x => Math.round((x - minX) / grid + 1e-6), cz = z => Math.round((z - minZ) / grid + 1e-6), lo = Math.max, hi = Math.min
  for (const r of scene.rooms) for (let z = lo(0, cz(r.y)); z < hi(D, cz(r.y + r.d)); z++) target.fill(1, z * W + lo(0, cx(r.x)), z * W + hi(W, cx(r.x + r.w)))
  const tri = scene.groups[0]
  for (let p = 0; p < tri.length; p += 30) {
    if (lo(tri[p + 1], tri[p + 11], tri[p + 21]) < .137 || hi(tri[p + 1], tri[p + 11], tri[p + 21]) > 1.87) continue
    const l = lo(0, cx(hi(tri[p], tri[p + 10], tri[p + 20]) - half)), t = lo(0, cz(hi(tri[p + 2], tri[p + 12], tri[p + 22]) - half)), r = hi(W, cx(lo(tri[p], tri[p + 10], tri[p + 20]) + half)), b = hi(D, cz(lo(tri[p + 2], tri[p + 12], tri[p + 22]) + half))
    if (r > l) for (let z = t; z < b; z++) filled.fill(1, z * W + l, z * W + r)
  }
  const { x, z, side } = scene.entry; let n = 0
  const visit = t => { if (target[t] && !filled[t]) { filled[t] = 2; stack[n++] = t } }
  visit(cz(z + [.514, 0, -.514, 0][side]) * W + cx(x + [0, -.514, 0, .514][side]))
  for (let p = 0; p < n; p++) { const t = stack[p]; visit(t - W); visit(t + W); if (t % W) visit(t - 1); if (t % W < W - 1) visit(t + 1) }
  return scene.rooms.flatMap((r, i) => { for (let z = lo(0, cz(r.y + .112)); z < hi(D, cz(r.y + r.d - .112)); z++) for (let x = lo(0, cx(r.x + .112)); x < hi(W, cx(r.x + r.w - .112)); x++) if (filled[z * W + x] === 2) return []; return [i] })
}
// Fixtures expected in each kind of room
export const wanted = { living: ['sofa', 'media', 'table'], kitchen: ['counter'], bedroom: ['bed'], bath: ['sink', 'WC', 'shower'], study: ['desk'] }
export const missing = scene => scene.circulation.layouts.flatMap((b, i) => (wanted[scene.rooms[i].type] || []).filter(n => !b.items.some(a => a.name === n)).map(n => `${i}:${n}`))
export function problems(p, k, style) {
  const scene = sceneOf(p, k, style); if (!scene.circulation) return { traced: true }
  const g = graph(scene), out = { lost: g.lost, doors: blockedDoors(scene), flood: unreachable(scene), through: g.through, missing: missing(scene), entry: scene.entry.index, links: scene.circulation.links.length }
  out.plan = scene.circulation.links.map(l => [Math.min(l.i, l.j), Math.max(l.i, l.j), l.x.toFixed(2), l.z.toFixed(2)].join()).sort().join(' ')
  out.private = g.through.filter(i => !['bath', 'balcony', 'study'].includes(scene.rooms[i].type)) // rooms you can only reach through a bedroom or a bathroom
  out.ok = !out.lost.length && !out.doors.length && !out.flood.length
  return out
}
// Rooms of the source arrays: no overlaps, no empty strips inside the outline are checked by eye, overlaps here.
export const overlaps = r => r.flatMap((a, i) => r.slice(i + 1).flatMap((b, j) => { const w = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]), d = Math.min(a[2] + a[4], b[2] + b[4]) - Math.max(a[2], b[2]); return w > .06 && d > .06 ? [[i, i + j + 1]] : [] }))
export { types }
// What a visitor sees first in a room: share of the picture closer than half a metre, and the distance straight ahead.
export function firstSight(p, k, room, style) {
  const v = p.vs[k], o = { rooms: scaled(p, v), room, seed: `${p.id}/${k}`, style, level: v.level, design: designOf(v, style) }, scene = parts(o), c = scene.vantage || fitView(scene, o); if (!c) return null
  const sub = (a, b) => a.map((q, i) => q - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return a.map(q => q / l) }
  const f = unit(sub(c.target, c.eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), t = Math.tan(c.fy / 2), near = [], tri = scene.groups[0]
  const rays = []; for (const y of [-.6, -.2, .2, .6]) for (const x of [-.75, -.45, -.15, .15, .45, .75]) rays.push(unit(f.map((q, i) => q + r[i] * x * t * 1.5 + u[i] * y * t))); rays.push(f); const hit = rays.map(() => 99)
  for (let n = 0; n < tri.length; n += 30) {
    const a = [tri[n], tri[n + 1], tri[n + 2]], e1 = sub([tri[n + 10], tri[n + 11], tri[n + 12]], a), e2 = sub([tri[n + 20], tri[n + 21], tri[n + 22]], a), s = sub(c.eye, a), q = cross(s, e1)
    for (let i = 0; i < rays.length; i++) { const h = cross(rays[i], e2), d = dot(e1, h); if (Math.abs(d) < 1e-9) continue; const w = dot(s, h) / d; if (w < 0 || w > 1) continue; const z = dot(rays[i], q) / d; if (z < 0 || w + z > 1) continue; const l = dot(e2, q) / d; if (l > .01 && l < hit[i]) hit[i] = l }
  }
  return { ahead: hit.at(-1), close: hit.slice(0, -1).filter(l => l < .5).length / (rays.length - 1) }
}
