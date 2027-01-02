// Home page with the two services, the renovation page and a page for every residential complex.
import { site } from '../data/site.js'
import { houses } from '../data/houses.js'
import { bank, bedOptions, bedsOf, complexes, sheetOf } from '../data/renovation.js'
import { projectNames, remarks, renoCopy as R, stories, styleNames, styleText, towns } from '../i18n/renovation.js'
import { esc } from '../lib/i18n.js'
import { icon } from '../lib/icons.js'
import { areaOf, words } from '../renovation/model.js'
import { factsHTML, firstState, hintText, looksHTML, modesHTML, roomsHTML, stageHTML, tabsHTML } from '../renovation/view.js'
import { business, crumbData, crumbs, link, page } from './layout.js'
import { houseSlug, routes } from './routes.js'

const interior = (k, key) => k.asset('renovation/interiors/' + key), town = (k, p) => k.x(towns[p.city]), nameOf = (k, p) => projectNames[p.project] ? k.x(projectNames[p.project]) : p.project
const tag = s => `<p class="tag">${s}</p>`, discuss = (k, cls) => link('tel:' + site.tel, icon('phone') + k.t('aDiscuss'), 'pill ' + cls), fill = (s, v) => s.replace(/\{(\w)\}/g, (m, q) => v[q])
// Card pictures: 480 px for phones and small cards, the original for the rest.
const photo = (k, key, sizes, alt, o = {}) => { const b = bank[key], s = interior(k, key); return `<picture><source type="image/avif" srcset="${s}-480.avif 480w, ${s}.avif ${b.width}w" sizes="${sizes}"><img src="${s}.webp" width="${b.width}" height="${b.height}" alt="${esc(alt)}"${o.first ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"></picture>` }
const service = (k, name, description, url) => ({ '@type': 'Service', name, description, serviceType: k.t('renovation'), provider: business(k), areaServed: { '@type': 'Country', name: { hy: 'Հայաստան', ru: 'Армения', en: 'Armenia' }[k.lang] }, url: k.env.origin + url })
export const swatch = i => `<span aria-hidden="true" class="rSamples rS${i}"><u></u><u></u><u></u></span>`

// ---- Home -----------------------------------------------------------------------------------
export function home(k) {
  const { t } = k, c = key => k.x(R[key]), h = houses.find(q => q.id === 'h320'), cover = k.asset('renovation/interiors/renovation-cover'), sample = k.go('flat-abovyan-hills')
  const tile = (href, pic, [a, b], sub, go) => `<a class="gTile" href="${href}">${pic}<span class="gCopy"><span class="gHeading">${a} <em>${b}</em></span><span class="gSub">${sub}</span><span class="gAct">${go}<span>${icon('right')}</span></span></span></a>`
  const body = `<h1 class="vh">${c('gateTitle')}</h1><div class="gSplit">${tile(k.go('catalogue'), k.pic(h, '(max-width:740px) 100vw, 50vw', { first: true, alt: '' }), k.x(R.gHouse), c('gHouseSub'), c('gHouseGo'))}${tile(k.go('renovation'), `<picture><source type="image/avif" srcset="${cover}-760.avif 760w, ${cover}.avif 1536w" sizes="(max-width:740px) 100vw, 50vw"><img src="${cover}-760.webp" srcset="${cover}-760.webp 760w, ${cover}.webp 1536w" sizes="(max-width:740px) 100vw, 50vw" width="1536" height="1024" alt="" fetchpriority="high" decoding="async"></picture>`, k.x(R.gFlat), c('gFlatSub'), c('gFlatGo'))}</div>
<div class="wrap gLine"><span>${t('aAcross')}</span><a href="#styles">${c('gInteriors')}${icon('down')}</a><a href="${k.go('designer')}">${icon('cube')}${c('gCreate')}</a></div>
<section class="wrap gTest" id="styles"><div class="gMenu">${tag(`Abovyan Hills · 70 ${t('m2')}`)}<h2>${k.x(R.gOne)[0]} <em>${k.x(R.gOne)[1]}</em></h2>
<div id="gChoice" role="group" aria-label="${t('aStyle')}">${styleNames.map((n, i) => `<button type="button" data-g="style:${i}" aria-pressed="${i === 1}">${swatch(i)}${n}</button>`).join('')}</div><p id="gDesc" aria-live="polite">${k.x(styleText[1])}</p>${link(sample, icon('cube') + c('gSee') + icon('right'), 'pill dark')}</div>
<div class="gResult" id="gVisual">${styleNames.map((n, i) => photo(k, 'trio' + i, '(max-width:740px) 92vw, 60vw', `${n} · Abovyan Hills`).replace('<img ', `<img class="${i === 1 ? 'on' : ''}" `)).join('')}<span id="gMix"><button type="button" class="gDivider" data-g="split">${icon('compare')}${t('aCompare')}</button></span><small>${c('gConcept')}</small><div><button class="orb" type="button" data-g="step:-1" aria-label="${t('prev')}">${icon('left')}</button><button class="orb" type="button" data-g="step:1" aria-label="${t('next')}">${icon('right')}</button></div></div></section>`
  const s = k.asset('houses/' + houseSlug(h)), preload = `<link rel="preload" as="image" type="image/avif" imagesrcset="${s}-760.avif 760w, ${s}.avif 1360w" imagesizes="(max-width:740px) 100vw, 50vw" fetchpriority="high">\n`
  // Addresses of earlier versions: filters, sections and houses that used to open on the home page.
  const old = { catalogue: k.go('catalogue'), renovation: k.go('renovation'), design: k.go('designer'), houses: Object.fromEntries(houses.map(q => [q.id, k.go(q.id)])) }
  return { path: routes.home[k.lang], html: page(k, { title: `${c('gateTitle')} | ${site.name}`, desc: c('gateDesc'), alternates: routes.home, body, script: 'gate', styles: ['reno'], cls: 'gatePage', preload, json: { old, looks: styleText.map(k.x) }, data: [business(k), { '@type': 'WebSite', '@id': k.env.origin + k.env.base + '#site', url: k.env.origin + k.env.base, name: site.name, inLanguage: ['hy', 'ru', 'en'], publisher: { '@id': k.env.origin + k.env.base + '#company' } }] }) }
}

// ---- Renovation -----------------------------------------------------------------------------
const drawn = (k, p) => k.env.drawings(p)
function flatCard(k, p, o = {}) {
  const { t } = k, w = words(t, k.lang), v = p.vs[0], many = p.vs.length > 1, name = nameOf(k, p)
  return `<article class="rCard" data-id="${p.id}"${o.hidden ? ' hidden' : ''}><a href="${k.go('flat-' + p.slug)}"><span class="rPaper rStill">${photo(k, v.albums[p.style][0], '(max-width:590px) 92vw, (max-width:980px) 45vw, 30vw', `${name} · ${styleNames[p.style]}`)}<span>${styleNames[p.style]}</span><small>${icon('layers')}${1 + p.sheets.length}</small></span>
<span class="rCaption"><span>${town(k, p)} · ${esc(p.company)}</span><h3>${esc(name)}</h3><span class="rLine">${icon(many ? 'layers' : 'bed')}<span data-info>${many ? `${t('aOptions')} · ${p.vs.length}` : [w.beds(bedsOf(v)), w.area(v)].filter(Boolean).join(' · ')}</span><span class="rGo">${icon('right')}</span></span></span></a></article>`
}
const faq = (k, list) => `<section class="faq"><h2>${k.x(R.faqTitle)}</h2>${list.map(([q, a]) => `<details><summary><span>${k.x(q)}</span>${icon('plus')}</summary><p>${k.x(a)}</p></details>`).join('')}</section>`
const country = k => `<div class="rCountry">${icon('home')}<p>${k.x(R.country)}</p><div class="rCalls">${link('tel:' + site.tel, icon('phone') + site.phone, 'pill dark')}<button class="pill outline" type="button" data-open="callback">${k.t('callback')}</button></div></div>`
export const startCards = 9
export function renovation(k) {
  const { t } = k, c = key => k.x(R[key]), w = words(t, k.lang), cover = k.asset('renovation/interiors/renovation-cover'), [a, b] = k.x(R.h1), path = [[t('renovation'), k.go('renovation')]], plans = complexes.some(p => drawn(k, p))
  const sorted = list => [...new Set(list)].sort((x, y) => x.localeCompare(y, k.lang)), pickBox = (id, label, blank, items) => `<label><span>${label}</span><select data-f="${id}"><option value="">${blank}</option>${items.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('')}</select>${icon('down')}</label>`
  const cities = Object.entries(towns).map(([, v]) => [v[3], k.x(v)]).sort((x, y) => x[1].localeCompare(y[1], k.lang)), same = list => sorted(list).map(v => [v, v])
  const body = `<section class="rHero"><picture><source type="image/avif" srcset="${cover}-760.avif 760w, ${cover}.avif 1536w" sizes="100vw"><img class="rCover" src="${cover}-760.webp" srcset="${cover}-760.webp 760w, ${cover}.webp 1536w" sizes="100vw" width="1536" height="1024" alt="" fetchpriority="high" decoding="async"></picture><div class="wrap rInner"><div class="rBody"><div class="rIntro">${tag(c('tag'))}<h1>${a} <em>${b}</em></h1><p>${c('lead')}</p><div class="rActions">${link('#find', c('choose') + icon('down'), 'pill opaque')}${link('tel:' + site.tel, icon('phone') + site.phone, 'pill glass')}</div></div><a class="rCorner" href="#styles"><span>${c('three')}</span><span class="orb">${icon('down')}</span></a></div></div></section>
<div class="wrap"><div class="rFinder" id="find">${pickBox('city', t('aCity'), t('aAllCities'), cities)}${pickBox('company', t('aCompany'), t('aAny'), same(complexes.map(p => p.company)))}${pickBox('project', t('aProject'), t('aAny'), same(complexes.map(p => nameOf(k, p))))}${pickBox('beds', t('aBeds'), t('aAny'), bedOptions.map(n => [n, n ? w.beds(n) : t('aStudio')]))}<button type="button" class="pill dark" data-r="results"><span>${t('aShow')} <b data-n>${complexes.length}</b></span>${icon('right')}</button></div>
<section id="browse"><div class="rHeading"><h2>${t('aFind')} <sup data-n>${complexes.length}</sup></h2><label class="rQuery"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input type="search" id="rSearch" aria-label="${t('aSearch')}" placeholder="${t('aSearch')}" autocomplete="off"></label></div>
<div class="rBar"><div id="rScopes" role="group" aria-label="${t('aFind')}">${[['', 'aAllComplexes'], ['apartment', 'aFlats'], ['floor', 'aFloors']].map(([v, n]) => `<button type="button" data-r="scope:${v}" aria-pressed="${!v}">${t(n)}</button>`).join('')}</div>${plans ? `<span id="rCardView"><button type="button" class="rReset" data-r="plans" aria-pressed="false">${icon('layers')}<span>${t('aDrawings')}</span></button></span>` : ''}<button type="button" class="rReset" data-r="clear">${icon('refresh')}${t('aClear')}</button></div>
<p class="vh" role="status" id="rStatus"></p><div id="rSpot" hidden></div><div id="rCards">${complexes.map((p, i) => flatCard(k, p, { hidden: i >= startCards })).join('\n')}</div><noscript><style>.rCard[hidden]{display:block!important}#rMore,.rFinder,.rBar,.rQuery{display:none!important}</style></noscript>
<div class="rZero" id="rZero" hidden><h3>${t('aNone')}</h3><p>${t('aNoneText')}</p><div class="btnRow"><button class="pill dark" type="button" data-r="clear">${t('aClear')}</button>${link('tel:' + site.tel, icon('phone') + site.phone, 'pill outline')}</div></div>
<div id="rMore"><button class="pill outline" type="button" data-r="more"><span>${t('aMore')} · ${startCards}</span>${icon('plus')}</button><button class="rAll" type="button" data-r="all">${t('aAllResults')} (${complexes.length})</button></div>${country(k)}</section>
<section id="styles" class="rStyles">${tag(site.name)}<h2>${c('three')}</h2><div class="rTriptych">${styleNames.map((n, i) => `<a href="${k.go('flat-abovyan-hills')}#s=${i + 1}">${photo(k, 'trio' + i, '(max-width:760px) 92vw, 30vw', `${n} · Abovyan Hills`)}<span><b>${n}</b>${icon('go')}</span><small>${k.x(styleText[i])}</small></a>`).join('')}</div></section></div>
<section class="wrap process" id="steps"><div>${tag(t('renovation'))}<h2>${c('stepsTitle')}</h2>${discuss(k, 'dark')}</div><div>${R.steps.map(([h, p], i) => `<details${i ? '' : ' open'}><summary><small>0${i + 1}</small><span>${k.x(h)}</span>${icon('plus')}</summary><p>${k.x(p)}</p></details>`).join('')}</div></section>
<div class="wrap article rArticle"><section id="estimate"><h2>${c('costTitle')}</h2><p class="text">${c('costText')}</p><ul class="dash">${R.cost.map(v => `<li>${k.x(v)}</li>`).join('')}</ul></section>${faq(k, R.faq)}<nav class="also">${link(k.go('catalogue'), t('building') + icon('right'), 'pill outline')}${link(k.go('designer'), t('designer') + icon('right'), 'pill outline')}</nav></div>`
  const preload = `<link rel="preload" as="image" type="image/avif" imagesrcset="${cover}-760.avif 760w, ${cover}.avif 1536w" imagesizes="100vw" fetchpriority="high">\n`
  const data = [crumbData(k, path), service(k, `${a} ${b}`, c('desc'), k.go('renovation')), { '@type': 'ItemList', numberOfItems: complexes.length, itemListElement: complexes.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: k.env.origin + k.go('flat-' + p.slug), name: nameOf(k, p) })) }, { '@type': 'FAQPage', mainEntity: R.faq.map(([q, x]) => ({ '@type': 'Question', name: k.x(q), acceptedAnswer: { '@type': 'Answer', text: k.x(x) } })) }]
  return { path: routes.renovation[k.lang], html: page(k, { title: c('title'), desc: c('desc'), alternates: routes.renovation, nav: 'renovation', body, over: true, script: 'flats', styles: ['reno'], cls: 'renoPage', preload, image: k.asset('renovation/og.jpg'), data }) }
}
// What the filters need beyond the cards themselves. Loaded when somebody touches a filter.
export const flatList = k => complexes.map(p => ({
  id: p.id, url: k.go('flat-' + p.slug), name: nameOf(k, p), city: towns[p.city][3], town: town(k, p), company: p.company, scope: p.plan_scope, style: p.style, sheets: 1 + p.sheets.length,
  find: [nameOf(k, p), p.project, p.company, p.domain, ...towns[p.city].slice(0, 3), p.example].join(' '),
  vs: p.vs.map(v => [bedsOf(v), areaOf(v), v.albums.map(a => a[0]), ...(drawn(k, p) ? [sheetOf(p, v).mini || sheetOf(p, v).pic] : [])])
}))

// ---- One complex ----------------------------------------------------------------------------
const latin = s => /[A-Za-z]$/.test(s)
// "in NovaVan Residence", "NovaVan Residence-ում", and a plain colon where a name cannot take an ending.
function heading(k, name) {
  const [hy, ru, en] = ['Բնակարանների վերանորոգում', 'Ремонт квартир', 'Apartment renovation']
  return { hy: latin(name) ? `${hy} ${name}-ում` : `${hy}՝ ${name}`, ru: /^(Ул|Т|Саят|Малх)/.test(name) ? `${ru}: ${name}` : `${ru} в ${name}`, en: `${en} in ${name}` }[k.lang]
}
const plural = (k, n, [hy, ru, en]) => `${n} ${{ hy, ru: ru[n % 10 === 1 && n % 100 !== 11 ? 0 : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? 1 : 2], en: en[n === 1 ? 0 : 1] }[k.lang]}`
export const variantsText = (k, n) => plural(k, n, ['տարբերակ', ['вариант', 'варианта', 'вариантов'], ['option', 'options']])
export const sheetsText = (k, n) => plural(k, n, ['գծագիր', ['чертёж', 'чертежа', 'чертежей'], ['drawing', 'drawings']])
const isPicture = u => /\.(png|jpe?g|webp)(?:$|\?)/i.test(u)
function webName(k, x, i) { const { t } = k, w = words(t, k.lang); return [`${t(x.locator ? 'aPosition' : x.floor ? 'aFloor' : 'aOption')} ${x.label || String(i + 1).padStart(2, '0')}`, x.area ? `${w.number(x.area)} ${t('m2')}` : '', x.rooms ? `${x.rooms} ${t('aRooms')}` : ''].filter(Boolean).join(' · ') } // ui: aPosition aFloor aOption
export function complexPage(k, p) {
  const { t } = k, c = key => k.x(R[key]), w = words(t, k.lang), name = nameOf(k, p), city = town(k, p), self = 'flat-' + p.slug, drawings = drawn(k, p), h1 = heading(k, name), path = [[t('renovation'), k.go('renovation')], [name, k.go(self)]]
  const slim = s => ({ ...(drawings ? { pic: s.pic, mini: s.mini } : {}), aspect: s.aspect, frame: s.frame, url: s.url, page: s.page, floor: s.floor, title: s.title, pdf: s.pdf }), used = new Set(p.vs.flatMap(v => v.albums.flat()))
  const remark = remarks[p.id] ? k.x(remarks[p.id]) : p.review_required ? k.x(remarks.city) : ''
  const flat = { id: p.id, n: p.n, name, style: p.style, plan_scope: p.plan_scope, drawings, remark, ...(drawings ? { pic: p.pic, mini: p.mini } : {}), frame: p.frame, aspect: p.aspect, plan_url: p.plan_url, page_url: p.page_url, pdf_page: p.pdf_page, vs: p.vs, sheets: p.sheets.map(slim) }
  const ctx = { p: flat, bank, t, lang: k.lang, img: key => interior(k, key), file: f => k.asset('renovation/' + f), s: firstState(p) }
  const areas = p.vs.map(areaOf).filter(Boolean), lo = Math.min(...areas), hi = Math.max(...areas), range = areas.length ? (lo === hi ? w.number(lo) : `${w.number(lo)}–${w.number(hi)}`) + ' ' + t('m2') : '', bedSet = [...new Set(p.vs.map(bedsOf))].sort((a, b) => a - b), nova = stories[p.id]
  const sum = `${variantsText(k, p.vs.length)}${range ? ` (${range})` : ''}`, title = `${h1}, ${city} | ${site.name}`, desc = fill(c('oneDesc'), { p: name, c: city, n: sum })
  const facts = [[t('aCity'), city], [t('aCompany'), esc(p.company)], [t('aOptions'), p.vs.length], ...(range ? [[c('areas'), range]] : []), [t('beds'), bedSet.map(n => n || t('aStudio')).join(', ')], [c('sheetsN'), 1 + p.sheets.length], ...(p.sourceChecked ? [[c('checked'), p.sourceChecked.split('-').reverse().join('.')]] : [])]
  const bySheet = [...new Set(p.vs.map(v => v.sh))].map(sh => p.vs.map((v, i) => [v, i]).filter(([v]) => v.sh === sh))
  const near = [...complexes.filter(q => q !== p && q.city === p.city), ...complexes.filter(q => q !== p && q.city !== p.city)].slice(0, 3), s0 = sheetOf(p, p.vs[0])
  const source = (href, text) => `<a target="_blank" rel="noopener noreferrer" href="${esc(href)}">${text}${icon('go')}</a>`
  const body = `<div class="wrap flatHead">${crumbs(k, path)}<div class="flatTitle"><div><h1>${esc(h1)}</h1><p>${city} · ${esc(p.company)}</p></div>${link(k.go('renovation'), icon('left') + c('back'), 'lineBtn')}</div></div>
<section id="rView" class="wrap" aria-label="${esc(name)}"><div class="rGrid"><div class="rMedia"><div class="rTabs" id="rTabs">${tabsHTML(ctx)}</div><div id="rModes">${modesHTML(ctx)}</div><div id="rStage" class="aStage">${stageHTML(ctx, true)}</div><div id="rRooms" class="aThumbs">${roomsHTML(ctx)}</div><p id="rHint">${hintText(ctx)}</p><div id="rStrip"></div></div>
<aside class="rSide"><div id="rFacts" aria-live="polite">${factsHTML(ctx)}</div><h2 class="rSmall">${t('aStyle')}</h2><div class="rLooks" id="rLooks">${looksHTML(ctx)}</div><p class="rDesc" id="rDesc">${k.x(styleText[p.style])}</p><div class="rContact">${discuss(k, 'dark')}<small>${t('aAcross')}</small></div>
<div class="rInfo"><strong>${c('sourceTitle')}</strong><div class="rLinks"><span id="rSource">${source(s0.url, s0.pdf ? `PDF · ${t('aPage')} ${s0.pdf}` : c('drawing'))}</span>${p.page_url ? source(p.page_url, c('projectPage')) : ''}${source(p.source_url, c('source'))}${source('https://' + p.domain, esc(p.domain))}</div></div></aside></div></section>
<div class="wrap flatMore"><section class="flatAbout"><div><h2>${esc(name)}, ${city}</h2>${(nova || []).map(x => `<p class="big">${k.x(x)}</p>`).join('')}<p${nova ? ' class="notes"' : ' class="big"'}>${desc}</p><p class="notes">${c('independent')}</p></div><dl class="specs">${facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></section>
${p.vs.length > 1 ? `<section id="plans"><h2>${c('plansTitle')}</h2><div class="rPlans${drawings ? '' : ' plain'}">${bySheet.map(list => { const [v, at] = list[0], s = sheetOf(p, v); return `<div class="rPlanCard">${drawings ? `<a href="#v=${at + 1}&amp;t=plan" tabindex="-1" aria-hidden="true"><img src="${ctx.file(s.mini || s.pic)}" alt="" loading="lazy" decoding="async"></a>` : ''}<ul>${list.map(([q, i]) => `<li><a href="#v=${i + 1}"><b>${esc(w.label(flat, q, true) || w.place(q.sh))}</b><span>${[w.area(q), w.beds(bedsOf(q))].filter(Boolean).join(' · ')}</span></a></li>`).join('')}</ul></div>` }).join('')}</div></section>` : ''}
${p.web.length ? `<section id="more"><h2>${t('aWeb')}</h2><p class="notes">${t(p.n === 11 ? 'aWebFloor' : 'aWebNote')}</p>${p.web.length > 7 ? `<input type="search" id="rWebSearch" placeholder="${t('aWebFind')}" aria-label="${t('aWebFind')}" autocomplete="off">` : ''}<div id="rRemote" hidden></div><ul class="rOffList" id="rOffList">${p.web.map((x, i) => `<li><a target="_blank" rel="noopener noreferrer" href="${esc(x.url)}"${drawings && isPicture(x.url) ? ' data-pic' : ''}>${esc(webName(k, x, i))}${icon(drawings && isPicture(x.url) ? 'photo' : 'go')}</a></li>`).join('')}</ul></section>` : ''}
<div class="rCountry">${icon('home')}<div><h2 class="rSmall">${c('missing')}</h2><p>${c('country')}</p></div><div class="rCalls">${link('tel:' + site.tel, icon('phone') + site.phone, 'pill dark')}<button class="pill outline" type="button" data-open="callback">${t('callback')}</button></div></div>
<section><h2>${c('nearby')}</h2><div class="rNear">${near.map(q => flatCard(k, q)).join('')}</div></section></div>`
  const mine = Object.fromEntries([...used].map(key => [key, { r: bank[key].r, width: bank[key].width, height: bank[key].height }])), ready = p.status === 'ready'
  return { path: routes[self][k.lang], flat: p.id, html: page(k, { title, desc, alternates: routes[self], nav: 'renovation', body, script: 'flat', styles: ['reno'], cls: 'flatPage', noindex: !ready, follow: true, preload: `<link rel="preload" as="image" type="image/avif" href="${interior(k, p.vs[0].albums[p.style][0])}.avif" fetchpriority="high">\n`, image: k.asset('renovation/og.jpg'), json: { flat, bank: mine, looks: styleText.map(k.x) }, data: [crumbData(k, path), service(k, h1, desc, k.go(self))] }) }
}
