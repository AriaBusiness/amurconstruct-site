import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanPhone, plural, validEmail, validPhone } from '../src/lib/check.js'
import { ui } from '../src/i18n/ui.js'
import { houses, areaPending, stoneHex } from '../src/data/houses.js'
import { fields, defaults } from '../src/data/options.js'
import { areaRange, change, fromHouse, houseArea, nextArea, plotConflict, sanitize } from '../src/lib/state.js'

test('phone: usual ways of writing pass, letters and wrong lengths do not', () => {
  for (const v of ['041885887', '+374 41 885887', '+374 (41) 88-58-87', '00374 41 885 887', '12345678', '123456789012345', ' 041 88 58 87 ']) assert.ok(validPhone(v), v)
  for (const v of ['', '1234567', '1234567890123456', '1234abc5678', '++37441885887', '374+41885887', '+374 41 885887 доб. 5', '(((12345678', '12345678)', '+', '--------', '٠٤١٨٨٥٨٨٧']) assert.ok(!validPhone(v), v)
  assert.equal(cleanPhone(' +374 (41) 88-58-87 '), '+37441885887')
})
test('email: real addresses pass, impossible domains do not', () => {
  for (const v of ['a@b.am', 'name.surname+tag@mail.example.co.uk', 'x_y-z@my-site.com', "o'neil@site.ru", 'имя@почта.рф', 'a@xn--80a1acny.xn--p1ai', ' a@b.am ']) assert.ok(validEmail(v), v)
  for (const v of ['', 'a', 'a@', '@b.am', 'a@b', 'a@-site..com', 'a@b/c.am', 'a@site-.com', 'a@.com', 'a@b..am', 'a b@c.am', 'a@@b.am', 'a..b@c.am', '.a@b.am', 'a@b.c', 'a@b.1', 'a@b,c.am']) assert.ok(!validEmail(v), v)
})
test('years follow the grammar of each language', () => {
  const say = n => ['hy', 'ru', 'en'].map((l, i) => plural(n, l, ui.years[i]))
  for (const n of [1, 21]) assert.equal(say(n)[1], 'год'); for (const n of [2, 3, 4, 22, 24]) assert.equal(say(n)[1], 'года'); for (const n of [5, 11, 12, 14, 20, 25, 30]) assert.equal(say(n)[1], 'лет')
  assert.equal(say(1)[2], 'year'); assert.equal(say(21)[2], 'years'); assert.equal(say(7)[0], 'տարի')
})
test('a catalogue house keeps its published area in the designer', () => {
  for (const h of houses) if (!areaPending.has(h.id)) { const s = fromHouse(h); assert.ok(Math.abs(s.area - h.area) <= 2, `${h.id}: ${s.area}`); assert.ok(Math.abs(Math.log(s.width / s.depth / (h.width / h.depth))) < .3, `${h.id}: ${s.width} x ${s.depth}`) }
})
test('package, stone and roof chosen on the house page reach the designer', () => {
  const facade = new Set(fields.get('facade').options.map(o => o.id)), base = fromHouse(houses[0])
  for (const stone of Object.keys(stoneHex)) assert.ok(facade.has(fromHouse(houses[0], { stone }).facade), stone)
  const s = fromHouse(houses[1], { service: 'shell', stone: 'basalt', roof: 'terracotta' }); assert.equal(s.service, 'shell'); assert.equal(s.facade, 'basalt'); assert.equal(s.roofColor, 'terracotta')
  for (const pick of [{ service: 'x', stone: '__proto__', roof: 'constructor' }, { service: 'renovation' }, { service: null, stone: null, roof: null }]) assert.deepEqual(fromHouse(houses[0], pick), base)
})
test('the area control never gets stuck', () => {
  for (const floors of ['1', 'mansard', '2']) {
    const s = sanitize({ ...defaults, floors, width: 6, depth: 6 }), [lo, hi] = areaRange(s); assert.equal(houseArea(s), lo)
    assert.equal(nextArea(s, -1), null); let n = 0
    for (let a = nextArea(s, 1); a != null && n < 60; a = nextArea(s, 1)) { const was = s.area; change(s, 'area', a); assert.ok(s.area > was, `${floors} ${was} -> ${a}`); n++ }
    assert.equal(n, 60); for (let a = nextArea(s, -1); a != null; a = nextArea(s, -1)) { const was = s.area; change(s, 'area', a); assert.ok(s.area < was) }
    assert.equal(s.area, lo); change(s, 'area', hi); assert.equal(s.area, hi); assert.equal(nextArea(s, 1), null)
  }
})
test('a house larger than the plot is reported', () => {
  const s = sanitize({ ...defaults, width: 30, depth: 20, floors: '1', plotArea: 150 }); assert.deepEqual(plotConflict(s), { house: 600, plot: 150 })
  change(s, 'plotArea', 600); assert.equal(plotConflict(s), null); change(s, 'plotArea', 599); assert.ok(plotConflict(s)); change(s, 'service', 'renovation'); assert.equal(plotConflict(s), null)
})
