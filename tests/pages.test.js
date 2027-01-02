import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { buildSite } from '../build/build.mjs'
import { houses } from '../src/data/houses.js'
import { complexes, drawingsOf } from '../src/data/renovation.js'
import { houseSlug } from '../src/pages/routes.js'

const ORIGIN = 'https://amurconstruct.am', out = { live: '.cache/test-live', demo: '.cache/test-demo', base: '.cache/test-base' }
await buildSite({ live: true, out: out.live }); await buildSite({ live: false, out: out.demo }); await buildSite({ live: false, out: out.base, base: '/preview/' })
const files = dir => fs.readdirSync(dir, { recursive: true }).map(f => String(f).replaceAll('\\', '/')).filter(f => f.endsWith('.html'))
const load = dir => new Map(files(dir).map(f => ['/' + f.replace(/index\.html$/, ''), fs.readFileSync(path.join(dir, f), 'utf8')]))
const live = load(out.live), demo = load(out.demo), one = (s, re) => s.match(re)?.[1], all = (s, re) => [...s.matchAll(re)].map(m => m[1])
const visible = s => s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;|\u00a0/g, ' ').replace(/\s+/g, ' ')
const service = u => u === '/admin/' || u === '/404.html' || u === '/configurator.html'
const content = [...live].filter(([u]) => !service(u)), flatOf = new Map(['/', '/ru/', '/en/'].flatMap(l => complexes.map(p => [[...live.keys()].find(u => u.startsWith(l === '/' ? '/bnakaran' : l) && u.endsWith('/' + p.slug + '/')), p]))), open = content.filter(([u]) => !flatOf.has(u) || flatOf.get(u).status === 'ready'), exists = (dir, u) => { const p = path.join(dir, decodeURI(u)); return fs.existsSync(p) && (fs.statSync(p).isFile() || fs.existsSync(path.join(p, 'index.html'))) }

test('every page has a unique title, description, one h1 and its own address', () => {
  const titles = new Set(), texts = new Set()
  for (const [u, s] of content) {
    const title = one(s, /<title>([^<]+)/), text = one(s, /name="description" content="([^"]+)/)
    assert.ok(title && title.length > 12 && title.length < 90, `${u} title ${title}`); assert.ok(text && text.length > 50 && text.length < 210, `${u} description ${text?.length}`)
    assert.ok(!titles.has(title), 'same title ' + title); assert.ok(!texts.has(text), 'same description ' + u); titles.add(title); texts.add(text)
    assert.equal((s.match(/<h1[\s>]/g) || []).length, 1, u + ' h1'); assert.equal(one(s, /rel="canonical" href="([^"]+)/), ORIGIN + u)
    const ids = all(s, / id="([^"]+)"/g); assert.equal(ids.length, new Set(ids).size, u + ' repeated id: ' + ids.filter((q, i) => ids.indexOf(q) !== i))
  }
  assert.equal(content.length, 3 * (29 + 1 + 81)); assert.equal(flatOf.size, 3 * 81)
})
test('language versions point at each other', () => {
  for (const [u, s] of content) {
    const alt = Object.fromEntries([...s.matchAll(/rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(m => [m[1], m[2].replace(ORIGIN, '')]))
    assert.deepEqual(Object.keys(alt).sort(), ['en', 'hy', 'ru', 'x-default'], u); const lang = one(s, /<html lang="([a-z]+)/); assert.equal(alt[lang], u)
    for (const l of ['hy', 'ru', 'en']) assert.ok(live.get(alt[l])?.includes(`hreflang="${lang}" href="${ORIGIN}${u}"`), `${u} -> ${alt[l]}`)
  }
})
test('no broken links, pictures or scripts, also from a subfolder', () => {
  for (const [dir, base] of [[out.live, '/'], [out.demo, '/'], [out.base, '/preview/']]) { const bad = new Set(); for (const [u, s] of load(dir)) for (const q of [...all(s, /(?:href|src|data-src|data-full)="(\/[^"#?]*)/g), ...all(s, /srcset="([^"]+)"/g).flatMap(v => v.split(',').map(x => x.trim().split(' ')[0]))]) if (q.startsWith('/')) { if (!q.startsWith(base) || !exists(dir, '/' + q.slice(base.length))) bad.add(`${u}: ${q}`) } assert.deepEqual([...bad].slice(0, 8), []) }
})
// #v=3&t=plan&s=1 on the page of a complex: flat 3, plan, style 1.
const flatState = (u, hash) => { const p = flatOf.get(u), q = new URLSearchParams(hash.replaceAll('&amp;', '&')), n = k => +(q.get(k) ?? 1); return p && [...q.keys()].every(k => 'vst'.includes(k)) && n('v') >= 1 && n('v') <= p.vs.length && n('s') >= 1 && n('s') <= 3 && /^(plan|3d|photo)$/.test(q.get('t') ?? 'plan') }
test('links to sections lead to existing sections', () => { for (const [u, s] of live) for (const m of s.matchAll(/href="(\/[^"#]*)?#([^"]+)"/g)) { const target = m[1] ? live.get(m[1]) : s; assert.ok(target?.includes(`id="${m[2]}"`) || /^(3d|interior|plan|structure|photo)$/.test(m[2]) || flatState(m[1] || u, m[2]), `${u} #${m[2]}`) } })
test('all 54 house pages carry the facts, both prices and the call button without scripts', () => {
  const P = JSON.parse(fs.readFileSync('src/data/prices.json', 'utf8')), money = n => String(n).replace(/\B(?=(\d{3})+$)/g, ' '); let n = 0
  for (const [u, s] of content) for (const h of houses) {
    if (!/<body[^>]*class="housePage/.test(s) || !u.endsWith('/' + houseSlug(h) + '/')) continue
    n++; const v = visible(s), lang = one(s, /<html lang="([a-z]+)/); assert.ok(v.includes(h.name[lang]), u)
    for (const k of ['turnkey', 'shell']) assert.ok(v.includes(money(P.houses[h.id][k])), `${u} ${k}`)
    assert.ok(s.includes('href="tel:+37441885887"')); assert.ok(all(s, /<svg[^>]*class="(plan)"/g).length >= (h.form === 'single' ? 1 : 2), u + ' sketches')
  }
  assert.equal(n, 54)
})
test('unconfirmed areas of three houses are not published anywhere', () => {
  for (const id of ['h186', 'h214', 'h242']) { const a = id.slice(1), rx = new RegExp(`(^|[^\\d])${a}(?:[.,]0)?\\s?(м²|m²|մ²|м2|քմ|ք\\.մ)`); for (const [u, s] of live) assert.ok(!rx.test(visible(s)), `${u} ${a}`) }
  for (const f of fs.readdirSync(out.live + '/assets/data')) for (const h of JSON.parse(fs.readFileSync(`${out.live}/assets/data/${f}`, 'utf8')).houses || []) if (/h186|h214|h242/.test(h.id)) assert.ok(!h.area, f + h.id)
})
test('no internal reports, removed buttons, place names or placeholders', () => {
  const rx = /критическ|замечани|статус исправл|QA\b|TODO|FIXME|lorem|Запросить цену|Скачать параметры|Request a price|Download parameters|Գնի հարցում|undefined|NaN|\[object|aprel|SAH\b/i
  // Real towns belong only to the renovation pages: the houses are concepts without an address.
  const towns = /Дилижан|Гарни|Севан|Гюмри|Dilijan|Garni|Sevan|Gyumri|Դիլիջան|Գառնի|Սևան|Գյումրի/i, reno = u => flatOf.has(u) || /veranorogum|remont|renovation/.test(u)
  for (const [u, s] of live) { const v = visible(s); assert.ok(!rx.test(v), `${u}: ${v.match(rx)?.[0]}`); if (!reno(u)) assert.ok(!towns.test(v), `${u}: ${v.match(towns)?.[0]}`) }
  for (const [u, s] of live) assert.ok(!/<!--(?!\[)/.test(s), 'comment in ' + u)
})
test('languages are not mixed on the pages', () => {
  for (const [u, s] of content) { const lang = one(s, /<html lang="([a-z]+)/), v = visible(s.replace(/<(?:div|details)[^>]*class="langs[\s\S]*?<\/(?:div|details)>/g, '')).replace(/Հայ(?:երեն)?|Рус(?:ский)?|English/gi, '')
    if (lang === 'hy') assert.ok(!/[\u0561-\u0587]: /.test(v), `${u}: colon`); if (lang !== 'ru') assert.ok(!/[А-Яа-яЁё]{2,}/.test(v), `${u}: ${v.match(/.{20}[А-Яа-яЁё]{2,}/)?.[0]}`); if (lang !== 'hy') assert.ok(!/[\u0531-\u0587]{2,}/.test(v), `${u}: ${v.match(/.{20}[\u0531-\u0587]{2,}/)?.[0]}`) }
})
test('structured data is valid and has no offers, ratings or invented facts', () => {
  for (const [u, s] of content) { const list = all(s, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g); assert.ok(list.length, u); for (const j of list) { const text = JSON.stringify(JSON.parse(j)); assert.ok(!/"offers"|"price"|aggregateRating|"review"/.test(text), u); assert.ok(text.includes('schema.org')) } if (u !== '/' && u !== '/ru/' && u !== '/en/') assert.ok(list.join('').includes('BreadcrumbList'), u) }
  assert.ok(/HomeAndConstructionBusiness|GeneralContractor/.test(live.get('/')))
})
test('live build is open to search, preview is closed', () => {
  for (const [u, s] of content) assert.equal(/noindex/.test(s), !open.some(q => q[0] === u), u); for (const u of ['/admin/', '/404.html']) assert.ok(/noindex/.test(live.get(u)), u); for (const [u, s] of demo) assert.ok(/noindex/.test(s), u)
  const map = fs.readFileSync(out.live + '/sitemap.xml', 'utf8'), urls = all(map, /<loc>([^<]+)<\/loc>/g); assert.deepEqual(urls.map(q => q.replace(ORIGIN, '')).sort(), open.map(([u]) => u).sort())
  assert.ok(/Sitemap: https:\/\/amurconstruct\.am\/sitemap\.xml/.test(fs.readFileSync(out.live + '/robots.txt', 'utf8'))); assert.equal(fs.readFileSync(out.live + '/CNAME', 'utf8').trim(), 'amurconstruct.am'); assert.ok(!fs.existsSync(out.demo + '/CNAME'))
})
test('old addresses still work', () => { assert.ok(live.get('/configurator.html').includes('/3d-konstruktor/')); assert.ok(live.has('/')) })
test('pictures have alt text and sizes; pages stay light', () => {
  for (const [u, s] of content) for (const m of s.matchAll(/<img[^>]*>/g)) { assert.ok(/ alt="/.test(m[0]), u + m[0]); assert.ok(/ width="\d+"/.test(m[0]) && / height="\d+"/.test(m[0]), u + m[0]) }
  for (const [u, s] of content) assert.ok(Buffer.byteLength(s) < 170e3, `${u} ${Buffer.byteLength(s)}`)
  for (const [u, s] of content) assert.ok(!/<script[^>]+src="https?:/.test(s), u)
})
test('drawings of developers are published only with their permission', () => {
  for (const p of complexes) for (const f of drawingsOf(p)) assert.equal(fs.existsSync(`${out.live}/assets/renovation/${f}`), !!p.drawingRights, f)
  for (const [u, p] of flatOf) if (!p.drawingRights) { assert.ok(!/renovation\/plans/.test(live.get(u)), u); assert.ok(live.get(u).includes(p.vs[0].sh ? p.sheets[p.vs[0].sh - 1].url.replaceAll('&', '&amp;') : p.plan_url.replaceAll('&', '&amp;')), u + ' link to the original') }
})
test('no word is written twice in the dictionaries', async () => {
  const { transform } = await import('esbuild')
  for (const f of fs.readdirSync('src/i18n')) { const { warnings } = await transform(fs.readFileSync('src/i18n/' + f, 'utf8'), { logLevel: 'silent' }); assert.deepEqual(warnings.map(w => w.text), [], f) }
})
test('a flat whose model differs from the drawing says so', () => {
  for (const [u, w] of [['/bnakaranneri-veranorogum/allur-residence/', 'պատշգամբն ավելի երկար է'], ['/ru/remont-kvartir/allur-residence/', 'В 3D балкон длиннее, чем на чертеже'], ['/en/apartment-renovation/allur-residence/', 'The balcony in 3D is longer than on the drawing']]) assert.ok(visible(live.get(u)).includes(w), u)
})
test('the home page offers both services and every complex is reachable from the catalogue', () => {
  for (const l of ['/', '/ru/', '/en/']) { const s = live.get(l); assert.equal((s.match(/class="gTile"/g) || []).length, 2, l) }
  for (const u of [...live.keys()].filter(u => /^\/(ru\/|en\/)?(bnakaranneri-veranorogum|remont-kvartir|apartment-renovation)\/$/.test(u))) { const s = live.get(u); for (const [q, p] of flatOf) if (q.startsWith(u)) assert.ok(s.includes(`href="${q}"`), `${u} ${p.slug}`) }
})
test('nothing private is published', () => { const names = fs.readdirSync(out.live, { recursive: true }).map(String); assert.ok(!names.some(n => /demo-photos|\.env|\.map$|\.md$|test|node_modules/i.test(n)), names.filter(n => /demo-photos|\.env|\.map$|\.md$|test/i.test(n)).join()) })
