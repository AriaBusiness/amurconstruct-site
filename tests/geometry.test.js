import test from 'node:test'
import assert from 'node:assert/strict'
import * as G from '#geometry'
import { houses } from '../src/data/houses.js'
import { floorSVG, elevation, levels, courtSVG, scheme } from '../src/lib/plans.js'

const measure = g => { let n = 0; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const m of g.groups.values()) { for (let i = 0; i < m.pos.length; i++) { const v = m.pos[i]; assert.ok(Number.isFinite(v), `${m.part} ${m.material}`); lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v) } n += m.idx.length / 3 } return { n, lo, hi } }
for (const h of houses) test(`${h.id} ${h.name.en}: facade, frame, rooms, sketches`, () => {
  const out = measure(G.house({ ...h, scene: 'outside', garden: false })), frame = G.house({ ...h, scene: 'frame', garden: false }), f = measure(frame)
  assert.ok(out.n > 500 && f.n > 100)
  // Nothing hangs outside the plot of the house or below the foundation.
  for (const a of [0, 2]) assert.ok(out.hi[a] - out.lo[a] < Math.max(h.width, h.depth) + 14, 'outline'); assert.ok(out.lo[1] > -1.6 && out.hi[1] < 13)
  // The frame stays inside the house.
  assert.ok(f.hi[0] - f.lo[0] <= out.hi[0] - out.lo[0] + .6 && f.hi[1] <= out.hi[1] + .1, 'frame outside the house')
  const parts = new Set([...frame.groups.values()].map(m => m.material)); for (const p of ['column', 'belt']) assert.ok(parts.has(p), p)
  const beds = [], baths = []
  for (const n of levels(h)) {
    const q = G.scheme(h, n), deep = Math.max(q.d, ...(q.outline || []).map(p => p[1]))
    assert.ok(q.rooms.length > 2)
    for (const r of q.rooms) {
      assert.ok(r.w > .8 && r.d > .8 && r.area > 0, r.code); assert.ok(r.x > -.05 && r.x + r.w < q.w + .05 && r.z > -.05 && r.z + r.d < deep + .05, `${r.code} outside the floor`)
      if (r.code === 'b') beds.push(r); if (r.code === 'h') baths.push(r)
      for (const o of q.rooms) if (o.index > r.index) assert.ok(Math.min(o.x + o.w, r.x + r.w) - Math.max(o.x, r.x) < .06 || Math.min(o.z + o.d, r.z + r.d) - Math.max(o.z, r.z) < .06, `${r.code}${r.index} overlaps ${o.code}${o.index}`)
    }
    measure(G.roomMesh({ ...h, layout: q, scene: 'inside', furniture: false, package: 'ready' }))
    for (const lang of ['hy', 'ru', 'en']) { const s = floorSVG(h, n, lang); assert.ok(!/NaN|undefined/.test(s)); assert.equal((s.match(/data-room=/g) || []).length, q.rooms.length) }
  }
  assert.equal(beds.length, h.beds, 'bedrooms'); assert.equal(baths.length, h.baths, 'bathrooms')
  if (h.form !== 'single') for (const n of [0, 1]) assert.ok(G.scheme(h, n).rooms.some(r => r.code === 's'), 'stairs on level ' + n)
  for (const side of [0, 1]) { const e = elevation(h, side, 350, 200); assert.ok(e.top > 3 && e.span > 5) }
})
test('unconfirmed areas never reach the sketches', () => { for (const id of ['h186', 'h214', 'h242']) { const h = houses.find(q => q.id === id); for (const n of levels(h)) assert.ok(!/м²/.test(floorSVG(h, n, 'ru', { pending: true }))) } assert.ok(courtSVG('hy').includes('44,7')) })
test('bedrooms and bathrooms are numbered through the whole house', () => {
  for (const h of houses) for (const [code, count] of [['b', h.beds], ['h', h.baths]]) {
    const nums = levels(h).flatMap(n => scheme(h, n).rooms).filter(r => r.code === code).map(r => r.num).sort((a, b) => a - b)
    assert.deepEqual(nums, Array.from({ length: count }, (_, i) => i + 1), h.id + code)
  }
})
