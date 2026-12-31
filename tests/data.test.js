import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import '../build/forge.mjs'
import { houses, areaPending } from '../src/data/houses.js'
import { steps, fields, defaults, qualityPresets } from '../src/data/options.js'
import { ui } from '../src/i18n/ui.js'
import { copy } from '../src/i18n/copy.js'
import { landings } from '../src/i18n/landings.js'
import { checkPrices } from '../src/lib/prices.js'

const P = JSON.parse(fs.readFileSync('src/data/prices.json', 'utf8'))
test('18 houses: two series, three of every type in each', () => {
  assert.equal(houses.length, 18); assert.equal(new Set(houses.map(h => h.id)).size, 18)
  for (const lang of ['hy', 'ru', 'en']) assert.equal(new Set(houses.map(h => h.name[lang])).size, 18)
  for (const tier of ['value', 'premium']) for (const form of ['single', 'double', 'attic']) assert.equal(houses.filter(h => h.tier === tier && h.form === form).length, 3, tier + form)
  assert.deepEqual([...areaPending].sort(), ['h186', 'h214', 'h242'])
})
test('36 fixed prices are valid and the shell is always cheaper', () => {
  assert.deepEqual(checkPrices(P), [])
  assert.equal(houses.flatMap(h => [P.houses[h.id].turnkey, P.houses[h.id].shell]).filter(v => v > 1e6).length, 36)
})
test('price validation finds mistakes', () => {
  const bad = f => { const c = structuredClone(P); f(c); return checkPrices(c).length }
  assert.ok(bad(c => { c.houses.h084.shell = c.houses.h084.turnkey + 1 })); assert.ok(bad(c => { delete c.houses.h320 })); assert.ok(bad(c => { c.facade.tuff = 'x' })); assert.ok(bad(c => { delete c.pool.size['8x4'] })); assert.ok(bad(c => { c.houses.h084.turnkey = NaN }))
})
test('every option has three labels and every default is a real option', () => {
  const all = v => ['hy', 'ru', 'en'].every(l => v?.[l])
  for (const q of steps) { assert.ok(all(q.title) && all(q.short), q.id) }
  for (const [id, f] of fields) { if (f.label) assert.ok(all(f.label), id); for (const o of f.options || []) assert.ok(all(o.label), id + o.id); assert.ok(id in defaults, id); if (f.options) for (const v of [defaults[id]].flat()) assert.ok(f.options.some(o => o.id === v), id) }
  for (const p of Object.values(qualityPresets)) for (const [k, v] of Object.entries(p)) assert.ok(fields.get(k).options.some(o => o.id === v), k + v)
})
test('languages are complete and not mixed', () => {
  const bad = [], one = (v, lang, at) => {
    const s = v.replace(/Amur Construct|WhatsApp|Telegram|Viber|Email|email|AMD|USD|EV|CCTV|PVC|\b3D\b|\bL\b|GitHub/g, '')
    if (lang === 'hy' && /[А-Яа-яЁё]/.test(s) || lang === 'hy' && /[A-Za-z]{3,}/.test(s) || lang === 'ru' && /[\u0530-\u058F]|[A-Za-z]{3,}/.test(s) || lang === 'en' && /[^\u0000-\u024F\u2000-\u22FF²³]/.test(s)) bad.push(`${at} ${lang}: ${v}`)
  }
  const walk = (o, at) => { if (Array.isArray(o) && o.length === 3 && o.every(x => typeof x === 'string')) { if (!at.endsWith('slug')) ['hy', 'ru', 'en'].forEach((l, i) => one(o[i], l, at)) } else if (o && typeof o === 'object') { if ('hy' in o && 'ru' in o) { if (!at.endsWith('slug')) for (const l of ['hy', 'ru', 'en']) one(o[l], l, at) } else for (const [k, v] of Object.entries(o)) if (typeof v !== 'function' && k !== 'texMix') walk(v, at + '.' + k) } }
  walk(ui, 'ui'); walk(copy, 'copy'); walk(landings, 'land'); walk(steps, 'steps'); walk(houses, 'houses')
  assert.deepEqual(bad, [])
})
