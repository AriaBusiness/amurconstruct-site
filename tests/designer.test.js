import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { house, roomMesh, scheme } from '#geometry'
import { defaults, fields, steps } from '../src/data/options.js'
import { houses } from '../src/data/houses.js'
import { change, fromHouse, houseArea, levelsOf, migrate, roomLimits, sanitize, toHouse } from '../src/lib/state.js'
import { estimate, mortgage } from '../src/lib/calc.js'

const P = JSON.parse(fs.readFileSync('src/data/prices.json', 'utf8')), fresh = (o = {}) => sanitize({ ...defaults, ...o })
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, any = a => a[Math.floor(rnd() * a.length)]
const randomState = () => { const s = {}; for (const [id, f] of fields) s[id] = f.type === 'multi' ? f.options.map(o => o.id).filter(() => rnd() > .5) : f.options ? any(f.options).id : typeof defaults[id] === 'boolean' ? rnd() > .5 : f.min + rnd() * (f.max - f.min); return s }
const solid = g => { let n = 0; for (const m of g.groups.values()) { for (const v of m.pos) if (!Number.isFinite(v)) return 0; n += m.idx.length } return n }

test('420 random designs: geometry, rooms and price', () => {
  for (let i = 0; i < 420; i++) {
    const s = sanitize(randomState()), h = toHouse(s), note = JSON.stringify(s)
    assert.ok(solid(house({ ...h, scene: 'outside', rich: true })), note); assert.ok(solid(house({ ...h, scene: 'frame', garden: false })), note)
    let beds = 0, baths = 0
    for (const n of levelsOf(s)) { const q = scheme(h, n); beds += q.rooms.filter(r => r.code === 'b').length; baths += q.rooms.filter(r => r.code === 'h').length; assert.ok(q.rooms.every(r => r.w > .85 && r.d > .8), note); if (i % 6 === 0) assert.ok(solid(roomMesh({ ...h, layout: q, scene: 'inside', furniture: false, package: 'ready' })), note) }
    assert.equal(beds, s.bedrooms, 'bedrooms ' + note); assert.equal(baths, s.bathrooms, 'bathrooms ' + note)
    const e = estimate(s, P); assert.ok(e.total > 1e6 && Number.isFinite(e.total)); assert.ok(Math.abs(e.lines.reduce((a, l) => a + l.amount, 0) - e.total) <= 5000)
    if (s.service !== 'renovation') assert.ok(estimate(s, P, 'shell').total < estimate(s, P, 'turnkey').total, note)
  }
})
test('every option changes the design and, where it has a price, the total', () => {
  const rich = fresh({ floors: '2', width: 14, depth: 11, garage: 'g1', kitchen: true, kids: true, landscape: true, pool: true, water: true, fence: true, lighting: true })
  const free = new Set(['trim', 'roofColor', 'reverse', 'kitchenStyle', 'bedrooms', 'width', 'poolPlace']), silent = []
  for (const [id, f] of fields) {
    const base = structuredClone(rich), values = f.type === 'multi' ? [[], ['gas', 'fireplace']] : f.options ? f.options.map(o => o.id) : typeof defaults[id] === 'boolean' ? [true, false] : [f.min, f.max]
    const seen = new Set(), totals = new Set()
    for (const v of values) { const s = structuredClone(base); change(s, id, v); seen.add(JSON.stringify(s)); totals.add(estimate(s, P).total) }
    assert.ok(seen.size > 1, id); if (totals.size === 1 && !free.has(id)) silent.push(id)
  }
  assert.deepEqual(silent, [])
})
test('width, depth, storeys and area stay consistent', () => {
  const s = fresh(); change(s, 'width', 16); change(s, 'depth', 10); assert.equal(s.area, 160); change(s, 'floors', '2'); assert.equal(s.area, 320)
  for (const area of [36, 60, 90, 150, 255, 400, 740, 1480]) { const q = fresh({ floors: area > 748 ? '2' : '1' }); change(q, 'area', area); assert.ok(Math.abs(houseArea(q) - area) <= Math.max(7, area * .04), `${area} -> ${houseArea(q)}`) }
  change(s, 'floors', 'mansard'); assert.equal(s.roofShape, 'gable'); change(s, 'roofShape', 'flat'); assert.equal(s.roofShape, 'gable')
})
test('bedrooms never exceed what the size can hold', () => { const s = fresh({ width: 7, depth: 7 }); change(s, 'bedrooms', 8); assert.equal(s.bedrooms, roomLimits(s).beds); assert.ok(s.bedrooms < 8) })
test('house classes and wall stone set the materials but keep a chosen facade', () => {
  const s = fresh(); change(s, 'quality', 'premium'); assert.equal(s.facade, 'travertine'); assert.equal(s.floorMat, 'marble'); change(s, 'quality', 'standard'); change(s, 'walls', 'brick'); assert.equal(s.facade, 'brick'); change(s, 'facade', 'wood'); change(s, 'walls', 'basalt'); assert.equal(s.facade, 'wood')
})
test('all 18 houses open in the designer with the same rooms and a similar price', () => {
  for (const h of houses) { const s = fromHouse(h); assert.equal(s.base, h.id); assert.ok(Math.abs(s.area - h.area) <= h.area * .13, `${h.id} ${s.area}`); assert.ok(h.beds - s.bedrooms <= 1 && s.bathrooms === h.baths, `${h.id}: ${s.bedrooms}/${h.beds} ${s.bathrooms}/${h.baths}`); const k = estimate(s, P, 'turnkey').total / P.houses[h.id].turnkey; assert.ok(k > .8 && k < 1.35, `${h.id} ${k}`) }
})
test('saved designs survive, damaged ones fall back, old ones are converted', () => {
  const s = sanitize(randomState()); assert.deepEqual(sanitize(JSON.parse(JSON.stringify(s))), s)
  for (const x of [null, 5, [], { width: 'x', floors: 'zz', heating: 'gas', bedrooms: -4 }, { width: 1e9 }]) assert.ok(estimate(sanitize(x), P).total > 0)
  const m = migrate({ project: 'h255', area: 255, floors: '2', bedrooms: 4, pool: true, poolSize: '10x5', facade: 'basalt', service: 'turnkey' }); assert.ok(Math.abs(m.area - 255) < 12); assert.equal(m.facade, 'basalt'); assert.equal(m.pool, true); assert.equal(migrate(null), null)
})
test('mortgage', () => { const q = mortgage(60e6, 30, 15, 12); assert.equal(Math.round(q.loan), 42e6); assert.ok(Math.abs(q.monthly - 504071) < 30); assert.equal(mortgage(60e6, 50, 10, 0).monthly, 250000) })
test('no option of the previous designer is lost', () => {
  const old = 'service plotArea terrain utilities quality area floors bedrooms bathrooms basement cellar reverse techRoom laundry walls roofShape roofMaterial roofColor chimney facade trim slats windows heating ac vent finish floorMat wallFinish kitchenStyle stairs stairsMat bathStyle garage kitchen kitchenType gazebo sauna terrace kids kidsPlayset kidsSandbox kidsTrampoline kidsHouse landscape landscapeStyle pool poolPlace poolShape poolSize poolLight poolHeat poolCover water fountain pond waterfall fence fenceType lighting lightPath lightFacade lightTrees lightGarland irrigation solar smart cctv alarm ev'.split(' ')
  for (const k of [...old, 'width', 'depth']) assert.ok(fields.has(k), k); assert.ok(steps.length >= 13)
})
