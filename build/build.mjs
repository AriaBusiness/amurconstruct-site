// Builds the whole site into dist/.
//   node build/build.mjs [--live] [--base=/folder/] [--out=dist]
// Without --live every page is closed for search engines (demo).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import esbuild from 'esbuild'
import { writeGeometry } from './forge.mjs'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); process.chdir(root)
const geometry = writeGeometry() // must exist before the page templates are imported
const arg = n => process.argv.find(a => a.startsWith(`--${n}=`))?.split('=')[1]
export async function buildSite({ live = false, base = '/', out = 'dist', origin } = {}) {
  const t0 = Date.now()
  const [{ site }, { houses }, { checkPrices }, P, R, { context }, { landings }, { copy }, { langs, pick }, { ui, translator }, N, D] = await Promise.all(['data/site.js', 'data/houses.js', 'lib/prices.js', 'pages/pages.js', 'pages/routes.js', 'pages/layout.js', 'i18n/landings.js', 'i18n/copy.js', 'lib/i18n.js', 'i18n/ui.js', 'pages/renovation.js', 'data/renovation.js'].map(f => import('../src/' + f)))
  const prices = JSON.parse(fs.readFileSync('src/data/prices.json', 'utf8')), bad = checkPrices(prices)
  if (bad.length) throw Error('prices.json: ' + bad.join('; '))
  origin ??= live ? site.url : 'https://ariabusiness.github.io'
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(out, 'assets'), { recursive: true })

  // Scripts and styles
  const js = await esbuild.build({ entryPoints: ['site', 'house', 'designer', 'admin', 'gate', 'flats', 'flat'].map(n => `src/client/${n}.js`), bundle: true, splitting: true, format: 'esm', minify: true, target: ['es2022', 'safari16'], outdir: `${out}/assets/app`, entryNames: '[name]-[hash]', chunkNames: 'c-[hash]', alias: { '#geometry': geometry }, metafile: true, legalComments: 'none', define: { DEMO: JSON.stringify(!live) }, logLevel: 'error' })
  const css = await esbuild.build({ entryPoints: ['src/styles/site.css', 'src/styles/reno.css'], bundle: true, minify: true, target: ['safari16', 'chrome110'], outdir: `${out}/assets/app`, entryNames: '[name]-[hash]', metafile: true, external: ['*.webp'], logLevel: 'error' })
  const files = {}, used = {}
  for (const [f, o] of Object.entries(css.metafile.outputs)) if (o.entryPoint) files[o.entryPoint.endsWith('site.css') ? 'css' : 'reno'] = path.relative(out + '/assets', f).replaceAll('\\', '/')
  for (const [f, o] of Object.entries(js.metafile.outputs)) if (o.entryPoint) {
    const name = path.basename(o.entryPoint, '.js'); files[name] = path.relative(out + '/assets', f).replaceAll('\\', '/')
    // Interface texts used by this script: t('key') calls and "ui: a b c" comments, chunks included.
    const seen = new Set(), keys = new Set(), walk = n => { if (seen.has(n)) return; seen.add(n); const q = js.metafile.outputs[n]; for (const s of Object.keys(q.inputs)) if (s.startsWith('src/client/') || s === 'src/renovation/model.js' || s === 'src/renovation/view.js') { const code = fs.readFileSync(s, 'utf8'); for (const m of code.matchAll(/\bt\('(\w+)'/g)) keys.add(m[1]); for (const m of code.matchAll(/\bt\(([^()]*)\)/g)) for (const q of m[1].matchAll(/'(\w+)'/g)) if (ui[q[1]]) keys.add(q[1]); for (const m of code.matchAll(/\/\/ ui: ([\w ]+)/g)) m[1].trim().split(/\s+/).forEach(v => keys.add(v)) } q.imports.forEach(i => i.path in js.metafile.outputs && walk(i.path)) }
    walk(f); used[name] = [...keys]
    for (const key of used[name]) if (!ui[key]) throw Error(`src/client/${name}.js uses an unknown text: ${key}`)
  }

  // Pictures get readable names, everything else is copied as is.
  for (const d of ['img/brand', 'models', 'tex']) fs.cpSync(`public/assets/${d}`, `${out}/assets/${d}`, { recursive: true })
  fs.copyFileSync('public/assets/img/og-image.jpg', `${out}/assets/img/og-image.jpg`)
  fs.mkdirSync(`${out}/assets/houses`, { recursive: true })
  const slug = Object.fromEntries(houses.map(h => [h.id, R.houseSlug(h)])), have = new Set(fs.readdirSync('public/assets/houses'))
  for (const f of have) { const [, id, rest] = f.match(/^(h\d+)(.*)$/) || []; if (slug[id]) fs.copyFileSync('public/assets/houses/' + f, `${out}/assets/houses/${slug[id]}${rest}`) }

  // Apartment pictures. On the published site a drawing of a developer appears only when editorial.json says it may.
  const plansHere = fs.existsSync('public/assets/renovation/plans'), drawings = p => (!live || p.drawingRights) && plansHere
  fs.cpSync('public/assets/renovation/interiors', `${out}/assets/renovation/interiors`, { recursive: true })
  for (const f of ['forest.webp', 'og.jpg']) fs.copyFileSync('public/assets/renovation/' + f, `${out}/assets/renovation/${f}`)
  for (const p of D.complexes) if (drawings(p)) for (const f of D.drawingsOf(p)) { const to = `${out}/assets/renovation/${f}`; fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync('public/assets/renovation/' + f, to) }

  // Pages
  // prices.demo = false removes the "sample price" labels everywhere.
  const env = { live, base, origin, prices, files, drawings, words: (name, lang) => Object.fromEntries(used[name].map(k => [k, translator(lang, prices)(k)])), shots: h => ['evening', 'living', 'kitchen', 'bedroom', 'bathroom', 'structure'].filter(n => have.has(`${h.id}-${n}.webp`)) }
  const pages = [], write = (p, text) => { const f = path.join(out, p.endsWith('/') ? p + 'index.html' : p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text) }
  for (const lang of langs) {
    const k = context(lang, env)
    pages.push(N.home(k), N.renovation(k), ...D.complexes.map(p => N.complexPage(k, p)), P.catalogue(k), ...Object.keys(copy.cats).map(c => P.category(k, c)), ...houses.map(h => P.housePage(k, h)), P.designer(k), ...landings.map(p => P.landing(k, p)), P.contacts(k))
    write(`/assets/data/houses-${lang}.json`, JSON.stringify(houses.map(h => ({ id: h.id, name: pick(h.name, lang), url: k.go(h.id), img: k.asset(`houses/${slug[h.id]}-480.webp`), area: k.areaOf(h), form: k.t(h.form), beds: h.beds, baths: h.baths, stone: k.t(h.stone), roof: k.t(h.roof), series: k.t(h.tier === 'premium' ? 'premium' : 'value'), ...prices.houses[h.id] }))))
  }
  for (const lang of langs) write(`/assets/data/flats-${lang}.json`, JSON.stringify(N.flatList(context(lang, env))))
  pages.push(P.notFound(context('hy', env)), P.admin(context('ru', env)))
  // Armenian uses its own signs instead of a colon and a full stop.
  const armenian = text => text.replace(/([\u0561-\u0587]): /g, '$1՝ ').replace(/([\u0561-\u0587])\. (?=[\u0531-\u0587\d])/g, '$1։ ')
  for (const p of pages) write(p.path, p.html.includes('<html lang="hy"') ? armenian(p.html) : p.html)

  // The old designer address keeps working, including links to a chosen project.
  const target = base + R.routes.designer.hy.slice(1)
  write('/configurator.html', `<!doctype html><html lang="hy"><head><meta charset="utf-8"><title>${copy.desH1[0]}</title><meta name="robots" content="noindex"><link rel="canonical" href="${origin}${target}"><script>var l;try{l=localStorage.getItem('sah.lang')}catch(e){}location.replace((${JSON.stringify(Object.fromEntries(langs.map(l => [l, base + R.routes.designer[l].slice(1)])))}[l]||${JSON.stringify(target)})+location.search)</script><meta http-equiv="refresh" content="1;url=${target}"></head><body><a href="${target}">${copy.desH1[0]}</a></body></html>`)

  const closed = new Set(D.complexes.filter(p => p.status !== 'ready').map(p => 'flat-' + p.slug)), open = Object.entries(R.routes).filter(([key]) => !closed.has(key)), day = new Date().toISOString().slice(0, 10), abs = p => origin + base + p.slice(1)
  if (live) {
    write('/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${open.flatMap(([key, r]) => langs.map(l => `<url><loc>${abs(r[l])}</loc><lastmod>${day}</lastmod>${langs.map(q => `<xhtml:link rel="alternate" hreflang="${q}" href="${abs(r[q])}"/>`).join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${abs(r.hy)}"/>${slug[key] ? `<image:image><image:loc>${abs(`/assets/houses/${slug[key]}.webp`)}</image:loc></image:image>` : ''}</url>`)).join('\n')}\n</urlset>\n`)
    write('/robots.txt', `User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: ${abs('/sitemap.xml')}\n`)
    write('/CNAME', fs.readFileSync('CNAME', 'utf8'))
  } else write('/robots.txt', 'User-agent: *\nDisallow: /\n')
  write('/.nojekyll', '')
  const size = d => fs.readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0)
  console.log(`${pages.length} pages, ${open.length * 3} addresses for search, ${(size(out) / 1e6).toFixed(1)} MB, ${Date.now() - t0} ms, ${live ? 'LIVE' : 'demo (closed for search engines)'}`)
  return { files, pages: pages.map(p => p.path), meta: js.metafile }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await buildSite({ live: process.argv.includes('--live'), base: arg('base') || '/', out: arg('out') || 'dist' })
