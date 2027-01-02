import test from 'node:test'
import assert from 'node:assert/strict'
import { Worker } from 'node:worker_threads'
import { complexes, byNumber, bedOptions, editorial, bank } from '../src/data/renovation.js'
import { overlaps } from './fixtures/flow.mjs'
import { bedsOf, areaOf, scaled, paired, sheetOf, NOVA, ALLUR } from '../src/renovation/model.js'

const sum = f => complexes.reduce((a, p) => a + f(p), 0)
test('the apartment catalogue is complete', () => {
  assert.equal(complexes.length, 81); assert.equal(new Set(complexes.map(p => p.id)).size, 81)
  assert.equal(new Set(complexes.map(p => p.city)).size, 15); assert.equal(new Set(complexes.map(p => p.company)).size, 65)
  assert.equal(sum(p => 1 + p.sheets.length), 321); assert.equal(sum(p => p.vs.length), 645); assert.equal(sum(p => p.web.length), 976)
})
test('addresses are unique, latin and every complex has an editorial line', () => {
  const s = complexes.map(p => p.slug); assert.equal(new Set(s).size, 81); for (const q of s) assert.match(q, /^[a-z0-9]+(-[a-z0-9]+)*$/)
  assert.deepEqual(Object.keys(editorial).sort(), complexes.map(p => p.id).sort())
  for (const p of complexes) { assert.ok(['ready', 'draft'].includes(p.status), p.id); if (p.status === 'ready') assert.ok(p.sourceChecked, p.slug + ' has no check date') }
})
test('every variant has its sheet, rooms and three albums of known pictures', () => {
  for (const p of complexes) for (const [k, v] of p.vs.entries()) {
    const id = `${p.id}/${k}`; assert.ok(sheetOf(p, v), id + ' sheet'); assert.equal(v.albums.length, 3, id); for (const a of v.albums) for (const q of a) assert.ok(bank[q], `${id} ${q}`)
    assert.ok(scaled(p, v).every(r => r.type && r.w > .4 && r.d > .4), id + ' rooms'); assert.equal(v.r.filter(r => r[0] === 'b').length, v.b, id + ' bedrooms')
    assert.deepEqual(overlaps(v.r), [], id + ' rooms on top of each other')
    for (const n of [v.area, v.totalArea]) assert.ok(n == null || n > 10, `${id} area ${n}`)
  }
  assert.ok(bedOptions.includes(0))
})
test('only NovaVan 62.2 and Allur 1.7 claim pictures made from their own model', () => {
  const list = complexes.flatMap(p => p.vs.flatMap((v, k) => paired(p, k) ? [`${p.id}/${k}`] : [])); assert.deepEqual(list.sort(), [NOVA + '/0', ALLUR + '/0'].sort())
  const n = byNumber(10), a = byNumber(15); assert.equal(areaOf(n.vs[0]), 62.2); assert.deepEqual(n.vs.map(areaOf), [62.2, 50.7, 52]); assert.equal(areaOf(a.vs[0]), 89); assert.equal(bedsOf(a.vs[0]), 2)
  const own = [...n.vs[0].albums.flat(), ...a.vs[0].albums.flat()]; assert.equal(new Set(own).size, 24)
})
test('people can walk through every apartment in all three styles', async () => {
  const of = 6, parts = await Promise.all(Array.from({ length: of }, (_, part) => new Promise((ok, no) => { const w = new Worker(new URL('./fixtures/flow-worker.mjs', import.meta.url), { workerData: { part, of } }); w.once('message', ok); w.once('error', no) })))
  const all = parts.flat(), bad = all.filter(x => !x.traced && !x.ok); assert.equal(all.length, 645 * 3); assert.equal(all.filter(x => x.traced).length, 9)
  assert.deepEqual(bad.slice(0, 6).map(x => JSON.stringify(x)), [], `${bad.length} scenes`)
  assert.deepEqual(all.filter(x => x.private?.length).map(x => x.key + ' ' + x.private), [], 'rooms behind a bedroom or a bathroom')
  const plans = {}; for (const x of all) if (!x.traced) (plans[x.key] ??= new Set()).add(x.plan); assert.deepEqual(Object.keys(plans).filter(k => plans[k].size > 1), [], 'doors move between the styles')
})
