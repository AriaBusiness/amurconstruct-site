import test from 'node:test'
import assert from 'node:assert/strict'
import { house, scheme, roomMesh } from '#geometry'
import { houses } from '../src/data/houses.js'
import { floorSVG } from '../src/lib/plans.js'
import { fromHouse, toHouse } from '../src/lib/state.js'

const levelsOf = h => h.form === 'single' ? [0] : [0, 1], near = (a, b) => Math.abs(a - b) < .02
test('rear windows: every window of the plan exists in the model and the other way round', () => {
  for (const h of houses) {
    const g = house({ ...h, scene: 'outside', garden: false }), model = (g.rear || []).map(([n, x]) => [n, x]), plan = levelsOf(h).flatMap(n => scheme(h, n).rooms.filter(r => r.row === 0).flatMap(r => r.openings.map(o => [n, o[0]])))
    assert.equal(model.length, plan.length, h.id); for (const [n, x] of plan) assert.ok(model.some(m => m[0] === n && near(m[1], x)), `${h.id} level ${n} x ${x}`)
  }
})
test('rear windows lie inside their room', () => {
  for (const h of houses) for (const n of levelsOf(h)) { const s = scheme(h, n); for (const r of s.rooms.filter(r => r.row === 0)) for (const [x, w, b, t] of r.openings) { assert.ok(x - w / 2 > r.x + s.left + .02 && x + w / 2 < r.x + r.w + s.left - .02, `${h.id} ${n} ${r.code}`); assert.ok(t - b >= .5 && w >= .59, `${h.id} ${n} ${r.code} ${w} x ${t - b}`) } }
})
test('side windows: the model, the plan and the rooms use the same ones, none crosses a wall', () => {
  let total = 0
  for (const h of houses) {
    const right = house({ ...h, scene: 'outside', garden: false }).right || [], seen = new Set()
    for (const n of levelsOf(h)) {
      const s = scheme(h, n); for (const [z, w] of s.sideGlass) {
        const i = right.findIndex(q => near(q[0] + h.depth, z) && near(q[1], w)); assert.ok(i >= 0, `${h.id} ${n} ${z}`); seen.add(i)
        for (const edge of [s.depth1, s.depth1 + s.mid]) assert.ok(z + w / 2 < edge + .01 || z - w / 2 > edge - .01, `${h.id}: a window crosses the wall at ${edge}`)
        const room = s.rooms.find(r => (r.side || []).some(q => q[0] === z)); assert.ok(room || s.voidX, `${h.id} ${n}: window without a room`)
      }
    }
    assert.equal(seen.size, right.length, h.id); total += right.length
  }
  assert.equal(total, 11)
})
test('plan: door openings are drawn after the outline of the hallway', () => {
  for (const h of houses) for (const n of levelsOf(h)) { const s = floorSVG(h, n, 'ru'), last = s.lastIndexOf('data-room='), first = s.indexOf('pgap'); assert.ok(first > last, `${h.id} ${n}`); assert.equal(s.split('pgap').length - 1, scheme(h, n).rooms.filter(r => r.row !== 2).length) }
})
test('the courtyard house shows its turned wing, the twin loft its real outline', () => {
  const court = houses.find(h => h.id === 'h186'), s = scheme(court, 0), l = s.rooms.find(r => r.code === 'l')
  assert.ok(l.turn.angle > .7 && l.poly.length === 7); assert.match(floorSVG(court, 0, 'ru'), /rotate\(-44\.\d+\)/)
  for (const [x, z] of l.poly) assert.ok(s.outline.some(p => near(p[0], x) && near(p[1], z)) || z < s.depth1 + s.mid + 3, `${x} ${z}`)
  assert.equal(scheme(houses.find(h => h.id === 'h242'), 1).outline.length, 12)
  const m = roomMesh({ ...court, layout: s, scene: 'inside', furniture: false, rich: true }); let far = 0; for (const g of m.groups.values()) for (let i = 2; i < g.pos.length; i += 3) far = Math.max(far, g.pos[i])
  assert.ok(far > 11, 'the wing is missing inside: ' + far)
})
test('designer plans show side windows too', () => {
  const s = fromHouse(houses[1]), h = toHouse(s), svg = floorSVG(h, 0, 'ru'); assert.ok(/M[\d.]+ [\d.]+v[\d.]+" class="pwin"/.test(svg))
})
