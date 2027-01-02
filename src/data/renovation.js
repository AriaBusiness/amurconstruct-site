// The apartment catalogue for the page templates: source list + editorial decisions.
// editorial.json, one line per complex:
//   slug           address of the page, never changes once published
//   status         "ready" lets search engines index the page, "draft" keeps it reachable but not indexed
//   sourceChecked  date when a person compared the numbers with the developer's own page
//   drawingRights  true only after the developer allowed us to show the drawings. Until then the published site links to the original
import fs from 'node:fs'
import { bedsOf, sheetOf } from '../renovation/model.js'

const dir = new URL('./renovation/', import.meta.url), read = f => JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'))
export const editorial = read('editorial.json'), { bank } = read('interiors.json')
const corrections = fs.existsSync(new URL('corrections.json', dir)) ? read('corrections.json') : {}
const all = read('index.json').map(i => { const p = { ...read(i.file), ...editorial[i.id] }; for (const [k, c] of Object.entries(corrections[p.id] || {})) Object.assign(p.vs[k], c); return p })
// The best prepared complexes come first, then the order of the source list.
const first = [10, 15, 2, 48, 79, 60, 68, 16, 12]
export const complexes = [...first.map(n => all.find(p => p.n === n)), ...all.filter(p => !first.includes(p.n))]
export const byNumber = n => all.find(p => p.n === n)
export const bedOptions = [...new Set(all.flatMap(p => p.vs.map(bedsOf)))].sort((a, b) => a - b)
export const drawingsOf = p => [...new Set([p.pic, p.mini, ...p.sheets.flatMap(s => [s.pic, s.mini])].filter(Boolean))]
export { bedsOf, sheetOf }
export const pictureKey = k => bank[k].src.replace(/\.\w+$/, '')
