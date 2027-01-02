// Asks every address of a build over HTTP and writes a table: node tools/urls.mjs <site, http://localhost:4175> <folder of the build> [table.csv]
// Checks the code of the answer, language, title, canonical, language links, search permission, site map and structured data.
import fs from 'node:fs'
import path from 'node:path'
const [site, dir, out] = process.argv.slice(2), map = fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8'), home = map.match(/<loc>(https:\/\/[^/<]+)/)[1]
const listed = new Set([...map.matchAll(/<loc>([^<]+)/g)].map(m => m[1].slice(home.length)))
const files = fs.readdirSync(dir, { recursive: true }).map(f => '/' + f.replaceAll('\\', '/')).filter(f => f.endsWith('.html'))
const urls = files.map(f => f.endsWith('/index.html') ? f.slice(0, -10) : f).sort(), one = (s, r) => s.match(r)?.[1] || ''
const rows = [], pages = {}, titles = {}
const ask = async u => { const r = await fetch(site + u, { redirect: 'manual' }); return [r.status, await r.text(), r.headers.get('content-type') || ''] }
for (let i = 0; i < urls.length; i += 12) await Promise.all(urls.slice(i, i + 12).map(async u => { const [code, html] = await ask(u); pages[u] = { code, html } }))
for (const u of urls) {
  const { code, html } = pages[u], bad = [], service = /http-equiv="refresh"/.test(html) ? 'переадресация' : u === '/404.html' ? 'страница ошибки' : u.startsWith('/admin/') ? 'служебная' : '', lang = one(html, /<html[^>]* lang="(\w+)"/), robots = one(html, /<meta name="robots" content="([^"]+)/), title = one(html, /<title>([^<]*)/)
  if (code !== 200) bad.push('код ' + code)
  let index = '', types = ''
  if (service) { if (!/noindex/.test(robots) && service !== 'переадресация') bad.push('нет noindex'); if (listed.has(u)) bad.push('лишняя в карте сайта'); const to = one(html, /http-equiv="refresh" content="[^"]*url=([^"]+)/i).replace(home, '').split(/[?#]/)[0]; if (service === 'переадресация' && !pages[to]) bad.push('ведёт в никуда: ' + to) }
  else {
    const want = u.startsWith('/ru/') ? 'ru' : u.startsWith('/en/') ? 'en' : 'hy', alt = Object.fromEntries([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(m => [m[1], m[2].slice(home.length)]))
    index = /noindex/.test(robots) ? 'нет' : 'да'
    if (lang !== want) bad.push('язык ' + lang); if (!title) bad.push('нет заголовка'); if (titles[lang + title]) bad.push('заголовок как у ' + titles[lang + title]); titles[lang + title] = u
    if ((html.match(/<h1[\s>]/g) || []).length !== 1) bad.push('H1 не один'); if (one(html, /<meta name="description" content="([^"]*)/).length < 50) bad.push('короткое описание')
    if (one(html, /<link rel="canonical" href="([^"]+)/) !== home + u) bad.push('canonical')
    if (['hy', 'ru', 'en'].some(l => !pages[alt[l]] || !pages[alt[l]].html.includes(`hreflang="${want}" href="${home + u}"`)) || alt['x-default'] !== alt.hy || alt[want] !== u) bad.push('языковые ссылки')
    if ((index === 'да') !== listed.has(u)) bad.push('карта сайта не совпадает с разрешением')
    try { types = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m => { const d = JSON.parse(m[1]); return (d['@graph'] || [d].flat()).map(q => q['@type']) }).flat().join(' + ') } catch { bad.push('разметка не читается') }
    if (!types) bad.push('нет разметки'); if (/"(price|offers|aggregateRating|review)"/.test(html)) bad.push('цены или оценки в разметке'); if (/localhost|github\.io/.test(html)) bad.push('чужой адрес')
  }
  rows.push([u, code, lang, service || 'страница', index, listed.has(u) ? 'да' : 'нет', types, bad.join('; ') || 'в порядке'])
}
for (const [u, want] of [['/net-takoy-stranitsy/', 404], ['/ru/remont-kvartir/net-takogo/', 404], ['/robots.txt', 200], ['/sitemap.xml', 200]]) { const [code] = await ask(u); rows.push([u, code, '', want === 404 ? 'несуществующий адрес' : 'служебный файл', '', '', '', code === want ? 'в порядке' : 'ожидался код ' + want]) }
for (const u of listed) if (!pages[u]) rows.push([u, '', '', 'карта сайта', '', 'да', '', 'такой страницы нет'])
const wrong = rows.filter(r => r.at(-1) !== 'в порядке')
if (out) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, '\ufeff' + [['Адрес', 'Код ответа', 'Язык', 'Вид', 'Открыта для поиска', 'В карте сайта', 'Разметка', 'Результат'], ...rows].map(r => r.map(v => /[;"\n]/.test(v) ? `"${String(v).replaceAll('"', '""')}"` : v).join(';')).join('\r\n') + '\r\n') }
console.log(rows.length, 'addresses,', listed.size, 'in the site map,', rows.filter(r => r[4] === 'нет').length, 'closed for search,', wrong.length, 'wrong'); for (const r of wrong.slice(0, 20)) console.log(r.join(' | '))
process.exit(wrong.length ? 1 : 0)
