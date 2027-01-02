// Page templates of the house section. Every function returns { path, html }. Home and apartments are in renovation.js.
import { socialLinks } from '../lib/social.js'
import { site } from '../data/site.js'
import { houses, areaPending, stoneHex, roofHexes } from '../data/houses.js'
import { contactFields } from '../data/options.js'
import { landings } from '../i18n/landings.js'
import { copy } from '../i18n/copy.js'
import { renoCopy } from '../i18n/renovation.js'
import { esc, money, num } from '../lib/i18n.js'
import { icon } from '../lib/icons.js'
import { scheme, floorSVG, courtSVG, levels, levelName, roomTitle } from '../lib/plans.js'
import { business, callButton, card, crumbData, crumbs, link, page } from './layout.js'
import { houseSlug, routes } from './routes.js'
import { sketch } from './sketch.js'

const slides = ['h320', 'h214', 'h204', 'h242'], byId = id => houses.find(h => h.id === id)
const L = (k, hy, ru, en) => ({ hy, ru, en })[k.lang]
const tag = s => `<p class="tag">${s}</p>`
const more = (href, text, cls = 'pill outline') => link(href, `${text}${icon('right')}`, cls)

const pickBox = (k, id, label, items) => `<label class="pick">${label}${icon('down')}<select data-filter="${id}" aria-label="${label}"><option value="">${k.t('all')}</option>${items.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label>`
function filters(k, o = {}) {
  const { t } = k
  return `<div class="filterRow flex"><div class="row">${o.form === false ? '' : pickBox(k, 'form', t('storeys'), ['single', 'double', 'attic'].map(v => [v, t(v)]))}${pickBox(k, 'area', t('area'), [['0-120', t('upTo120')], ['121-200', t('to200')], ['201-', t('over200')]])}${pickBox(k, 'beds', t('beds'), [2, 3, 4, 5].map(v => [v, v]))}<button type="button" class="clearBtn" data-clear hidden>${t('reset')}</button></div>
<label class="pick sortPick">${icon('sort')}<span data-sortname>${t('sDefault')}</span><select data-sort aria-label="${t('sort')}">${[['', 'sDefault'], ['small', 'sSmall'], ['large', 'sLarge'], ['cheap', 'sCheap'], ['costly', 'sCostly']].map(([v, n]) => `<option value="${v}">${t(n)}</option>`).join('')}</select></label></div>`
}
const tiers = k => `<div class="tier" role="group" aria-label="${k.t('series')}">${[['', 'all'], ['value', 'value'], ['premium', 'premium']].map(([v, n]) => `<button type="button" data-tier="${v}" aria-pressed="${!v}">${k.t(n)}</button>`).join('')}</div>`
const cards = (k, list, first = 0) => `<p class="notes pendingNote" data-pendingnote role="status" hidden></p><div class="cards" data-cards>${list.map((h, i) => card(k, h, i < first)).join('\n')}</div><div class="empty" data-empty hidden><h3>${k.t('none')}</h3><p>${k.t('noneText')}</p><button class="pill dark" type="button" data-clear>${k.t('reset')}</button></div>`
const invite = k => `<a class="rInvite" href="${k.go('renovation')}"><img src="${k.asset('renovation/interiors/trio1-480.avif')}" width="150" height="84" alt="" loading="lazy" decoding="async"><span><strong>${k.t('renovation')}</strong><small>${k.x(renoCopy.invite)}</small></span><span class="orb">${icon('right')}</span></a>`
const designerBlock = k => `<section class="wrap"><div class="customBlock"><div>${tag(k.t('designer'))}<h2>${k.c('ownTitle')}</h2><p>${k.c('ownText')}</p>${link(k.go('designer'), icon('cube') + k.c('ownBtn'), 'pill opaque')}</div><div class="sketch">${sketch}</div></div></section>`
const stepList = (k, open) => copy.steps.map(([h, p], i) => `<details${open || !i ? ' open' : ''}><summary><small>0${i + 1}</small><span>${k.x(h)}</span>${icon('plus')}</summary><p>${k.x(p)}</p></details>`).join('')
const packList = (k, key) => {
  const inside = copy[key === 'turnkey' ? 'inTurnkey' : 'inShell'], out = copy[key === 'turnkey' ? 'outTurnkey' : 'outShell']
  return `<ul class="ticks">${inside.map(v => `<li>${icon('check')}${k.x(v)}</li>`).join('')}${out.map(v => `<li class="no">${icon('minus')}${k.x(v)}</li>`).join('')}</ul>`
}
const packages = (k, P) => `<div class="packTable">${['turnkey', 'shell'].map(key => `<section class="packCard ${key}"><h3>${k.t(key)}</h3><p class="packNote">${k.t(key + 'Note')}</p>${P ? `<p class="packPrice">${k.price(P[key])}</p>` : ''}${packList(k, key)}</section>`).join('')}</div>`

const listData = (k, list) => ({ '@type': 'ItemList', numberOfItems: list.length, itemListElement: list.map((h, i) => ({ '@type': 'ListItem', position: i + 1, url: k.env.origin + k.go(h.id), name: k.L(h.name) })) })
const catLinks = (k, on) => `<nav class="catLinks" aria-label="${k.t('catalogue')}">${link(k.go('catalogue'), k.t('all'), '', on ? '' : ' aria-current="page"')}${Object.entries(copy.cats).map(([key, v]) => link(k.go('cat-' + key), k.t(key), '', on === key ? ' aria-current="page"' : '')).join('')}</nav>`
// The main page about houses. Its address is the former catalogue, its content also holds the former home page.
export function catalogue(k) {
  const { t, c } = k, first = byId(slides[0]), path = [[t('projects'), k.go('catalogue')]]
  const body = `<section class="cover" data-slides='${JSON.stringify(slides.map(id => { const h = byId(id), s = k.asset('houses/' + houseSlug(h)); return { s, n: k.L(h.name), a: k.areaOf(h), f: t(h.form), u: k.go(id), alt: k.imgAlt(h) } })).replace(/'/g, '&#39;')}'>
<div id="heroPhoto">${k.pic(first, '100vw', { first: true })}</div><div class="heroShade"></div>
<div class="wrap heroRows"><div class="heroCopy"><h1><span class="tag">${c('tag')}</span><span class="vh">: </span>${c('h1a')} <em>${c('h1b')}</em></h1>
<div class="heroActions">${link('#catalogue', t('allHouses') + icon('right'), 'pill opaque')}${link(k.go('designer'), icon('cube') + t('create3d'), 'pill glass')}</div></div>
<div class="heroBottom flex"><div class="carousel row"><button class="orb" type="button" data-slide="-1" aria-label="${t('prev')}">${icon('left')}</button><button class="orb" type="button" data-slide="1" aria-label="${t('next')}">${icon('right')}</button><div class="pages row"><b data-slideno>01</b><i class="meter"></i><span>0${slides.length}</span></div></div>
<a id="feature" class="row" href="${k.go(first.id)}"><span><b data-slidename>${esc(k.L(first.name))}</b><small data-slideinfo>${k.areaOf(first)} · ${t(first.form)}</small></span><span class="orb">${icon('go')}</span></a></div></div></section>
<section class="wrap catalog" id="catalogue"><div class="flex catalogHead"><h2>${t('catalogue')}<sup data-count>${houses.length}</sup></h2>${tiers(k)}</div><p class="big catText">${c('catText')}</p>${catLinks(k)}${filters(k)}${cards(k, houses, 0)}${invite(k)}</section>
${designerBlock(k)}
<section class="wrap intro"><div>${tag(site.name)}<h2>${c('introTitle')}</h2></div><div><p class="big">${c('introText')}</p><div class="ways"><a href="#catalogue"><h3>${c('way1')}${icon('go')}</h3><p>${c('way1t')}</p></a><a href="${k.go('designer')}"><h3>${c('way2')}${icon('go')}</h3><p>${c('way2t')}</p></a></div></div></section>
<section class="wrap services" id="services">${tag(t('services'))}<h2>${c('servTitle')}</h2><div class="servGrid">${landings.map(p => `<a href="${k.go('land-' + p.id)}">${k.pic(byId(p.image), '(max-width:760px) 92vw, 23vw', { alt: k.L(p.h1) })}<h3>${k.L(p.nav)}${icon('go')}</h3><p>${k.L(p.lead)}</p></a>`).join('')}</div></section>
<section class="wrap process" id="process"><div>${tag(t('process'))}<h2>${c('processTitle')}</h2>${link(`tel:${site.tel}`, icon('phone') + t('callOrder'), 'pill dark')}</div><div>${stepList(k)}</div></section>
<section class="wrap why"><h2>${c('whyTitle')}</h2><ul>${copy.why.map(([h, p]) => `<li><h3>${k.x(h)}</h3><p>${k.x(p)}</p></li>`).join('')}</ul></section>`
  const preload = (s => `<link rel="preload" as="image" type="image/avif" imagesrcset="${s}-760.avif 760w, ${s}.avif 1360w" imagesizes="100vw" fetchpriority="high">\n`)(k.asset('houses/' + houseSlug(first)))
  return { path: routes.catalogue[k.lang], html: page(k, { title: c('homeTitle'), desc: c('homeDesc'), alternates: routes.catalogue, nav: 'catalogue', body, over: true, cls: 'homePage', preload, data: [crumbData(k, path), { '@type': 'Service', name: c('tag'), description: c('homeDesc'), serviceType: t('building'), provider: business(k), areaServed: { '@type': 'Country', name: L(k, 'Հայաստան', 'Армения', 'Armenia') }, url: k.env.origin + k.go('catalogue') }, listData(k, houses)] }) }
}
export function category(k, key) {
  const v = copy.cats[key], list = houses.filter(h => h.form === key), title = k.x(v.title), path = [[k.t('projects'), k.go('catalogue')], [title, k.go('cat-' + key)]], text = k.x(v.text)
  const body = `<div class="wrap head">${crumbs(k, path)}<h1>${title}</h1><p class="big">${text}</p>${catLinks(k, key)}</div><section class="wrap catalog flush" id="catalogue"><div class="flex catalogHead"><h2 class="small">${k.t(key)}<sup data-count>${list.length}</sup></h2>${tiers(k)}</div>${filters(k, { form: false })}${cards(k, list, 3)}</section>${designerBlock(k)}`
  const desc = text.split(/(?<=[.։])\s/).slice(0, 2).join(' ')
  return { path: routes['cat-' + key][k.lang], html: page(k, { title: `${title} | ${site.name}`, desc, alternates: routes['cat-' + key], nav: 'catalogue', body, image: k.asset(`houses/${houseSlug(list[0])}-og.jpg`), data: [crumbData(k, path), listData(k, list)] }) }
}

// ---- House ----------------------------------------------------------------------------------
const roofName = { graphite: ['Գրաֆիտ', 'Графит', 'Graphite'], brown: ['Շոկոլադ', 'Шоколад', 'Chocolate'], terracotta: ['Թրծակավ', 'Терракота', 'Terracotta'], sage: ['Մոխրականաչ', 'Серо-зелёный', 'Sage green'] }
const shotName = { evening: ['Տունը երեկոյան', 'Дом вечером', 'The house in the evening'], living: ['Հյուրասենյակ', 'Гостиная', 'Living room'], kitchen: ['Խոհանոց', 'Кухня', 'Kitchen'], bedroom: ['Ննջասենյակ', 'Спальня', 'Bedroom'], bathroom: ['Սանհանգույց', 'Санузел', 'Bathroom'], structure: ['Երկաթբետոնե կմախք', 'Железобетонный каркас', 'Reinforced concrete frame'] }

// floors: the buttons that switch the storey, on the picture itself so that nobody misses the upper floor.
export const stageTools = (k, modes, floors = '') => {
  const { t } = k
  return `<div class="modes" id="mode" role="group">${modes.map(([id, n], i) => `<button type="button" data-mode="${id}" aria-pressed="${!i}">${n}</button>`).join('')}</div>
<div class="modes" id="floors" role="group" aria-label="${t('storeys')}" hidden>${floors}</div>
<button class="orb stageButton" id="evening" type="button" aria-pressed="false" aria-label="${t('evening')}" title="${t('evening')}" hidden>${icon('moon')}</button>
<div id="toolset" hidden><button class="orb stageButton" type="button" data-tool="spin" aria-pressed="false" aria-label="${t('spin')}" title="${t('spin')}">${icon('spin')}</button><button class="orb stageButton" type="button" data-tool="front" aria-label="${t('frontView')}" title="${t('frontView')}">${icon('home')}</button><button class="orb stageButton" type="button" data-tool="top" aria-label="${t('topView')}" title="${t('topView')}">${icon('plan')}</button><button class="orb stageButton" type="button" data-tool="reset" aria-label="${t('resetView')}" title="${t('resetView')}">${icon('refresh')}</button><button class="orb stageButton" type="button" data-tool="in" aria-label="${t('zoomIn')}" title="${t('zoomIn')}">${icon('plus')}</button><button class="orb stageButton" type="button" data-tool="out" aria-label="${t('zoomOut')}" title="${t('zoomOut')}">${icon('minus')}</button><button class="orb stageButton" type="button" data-tool="full" aria-label="${t('full')}" title="${t('full')}">${icon('toScreen')}</button></div>
<p id="hint" hidden>${icon('spin')}<span>${t('drag')}</span></p><p id="stageStatus" role="status" hidden></p>`
}
export function planBlock(k, h, o = {}) {
  const pending = areaPending.has(h.id)
  return levels(h).map(n => {
    const q = scheme(h, n), dims = r => q.wingless ? '' : `${num(r.w, k.lang)} × ${num(r.d, k.lang)} ${k.t('m')}`
    return `<section class="floor" data-floor="${n}"><div class="floorPlan">${floorSVG(h, n, k.lang, { pending })}</div><div class="floorRooms"><h3>${levelName(h, n, k.lang)}${pending ? '' : `<span>${num(q.A, k.lang)} ${k.t('m2')}</span>`}</h3><table><caption class="vh">${k.t('rooms')}</caption><tbody>${q.rooms.map(r => `<tr><td>${String(r.index + 1).padStart(2, '0')}</td><th scope="row">${roomTitle(r, k.lang)}</th>${pending ? '' : `<td>${dims(r)}</td><td>${num(r.area, k.lang)} ${k.t('m2')}</td>`}</tr>`).join('')}</tbody></table></div></section>`
  }).join('')
}
export function housePage(k, h) {
  const { t, c } = k, i = houses.indexOf(h), P = k.env.prices.houses[h.id], name = k.L(h.name), pending = areaPending.has(h.id), s = k.asset('houses/' + houseSlug(h)), form = t(h.form), lower = form.toLowerCase()
  const prev = houses[(i + houses.length - 1) % houses.length], next = houses[(i + 1) % houses.length], path = [[t('projects'), k.go('catalogue')], [name, k.go(h.id)]], area = pending ? '' : `${h.area} ${t('m2')}`
  const kind = { single: L(k, 'մեկհարկանի տան նախագիծ', 'проект одноэтажного дома', 'single-storey house design'), double: L(k, 'երկհարկանի տան նախագիծ', 'проект двухэтажного дома', 'two-storey house design'), attic: L(k, 'մանսարդով տան նախագիծ', 'проект дома с мансардой', 'house design with a loft') }[h.form]
  const title = `${name}: ${kind}${area ? ` ${area}` : ''} | ${site.name}`
  const bedsText = L(k, `${h.beds} ննջասենյակ`, `${h.beds} ${h.beds < 5 ? 'спальни' : 'спален'}`, `${h.beds} bedrooms`), bathsText = L(k, `${h.baths} սանհանգույց`, `${h.baths} ${h.baths === 1 ? 'санузел' : 'санузла'}`, h.baths === 1 ? '1 bathroom' : `${h.baths} bathrooms`)
  const desc = `${name}: ${kind}${area ? `, ${area}` : ''}, ${bedsText}, ${bathsText}, ${t(h.stone).toLowerCase()}. ${L(k, '3D մոդել, ինտերիեր, հատակագիծ և երկու օրինակելի գին՝ բանալին ձեռքին և սև կարկաս։', '3D-модель, интерьер, планировка и две примерные цены: под ключ и черновой вариант.', '3D model, interior, floor plan and two sample prices: turnkey and shell.')}`
  const specs = [['area', pending ? t('pending') : area], ['storeys', form], ['beds', h.beds], ['baths', h.baths], ['stone', t(h.stone)], ['roof', t(h.roof)]]
  const lv = levels(h), shots = k.env.shots(h)
  const roomsList = lv.map(n => { const q = scheme(h, n); return `<div data-levelrooms="${n}"${n ? ' hidden' : ''}>${q.rooms.map(r => `<button class="roomRow" type="button" data-room="${r.index}" data-level="${n}"><i>${String(r.index + 1).padStart(2, '0')}</i><span>${roomTitle(r, k.lang)}</span><b>${pending ? '' : `${num(r.area, k.lang)} ${t('m2')}`}</b>${icon('go')}</button>`).join('')}</div>` }).join('')
  const floors = lv.length > 1 ? lv.map(n => `<button type="button" data-level="${n}" aria-pressed="${n === 0}">${levelName(h, n, k.lang)}</button>`).join('') : ''
  const swatch = (group, key, hex, label, on, stone) => `<button type="button" class="swatch${stone ? ' stone' : ''}" style="--c:${hex}" data-${group}="${key}" aria-pressed="${on}" aria-label="${label}" title="${label}"></button>`
  const body = `<div class="studioBar wrap"><div class="row">${link(k.go('catalogue'), icon('left') + t('catalogue'), 'lineBtn')}<a class="orb" href="${k.go(prev.id)}" aria-label="${t('prev')}: ${esc(k.L(prev.name))}">${icon('left')}</a><span class="count">${String(i + 1).padStart(2, '0')} / ${houses.length}</span><a class="orb" href="${k.go(next.id)}" aria-label="${t('next')}: ${esc(k.L(next.name))}">${icon('right')}</a></div>
<div class="row"><button class="lineBtn" type="button" data-compare="${h.id}" aria-pressed="false">${icon('compare')}<span>${t('compare')}</span></button><button class="orb" type="button" data-fav="${h.id}" aria-pressed="false" aria-label="${t('save')}">${icon('heart')}</button></div></div>
<div class="studio" id="studio" data-mode="photo"><div id="stage"><div id="still">${k.pic(h, '(max-width:760px) 100vw, 69vw', { first: true })}</div><div id="model"></div><div id="planStage" hidden></div>
${stageTools(k, [['photo', t('photo')], ['3d', '3D'], ['interior', t('interior')], ['plan', t('plan')], ['structure', t('structure')]], floors)}
<button class="stageButton splitBtn" id="splitBtn" type="button" aria-pressed="false" hidden>${icon('compare')}${t('slider')}</button><div id="splitRange" role="slider" tabindex="0" aria-label="${t('sliderHint')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" hidden><span>⇆</span></div></div>
<aside id="properties"><p class="tag">${t(h.tier === 'premium' ? 'premiumSeries' : 'valueSeries')}</p><h1>${esc(name)}<small class="vh">: ${kind}</small></h1>
<div data-when="photo 3d"><dl class="specs">${specs.map(([a, b]) => `<div><dt>${t(a)}</dt><dd>${b}</dd></div>`).join('')}</dl></div>
<div data-when="interior plan" hidden><div class="segment" data-when="plan" data-sheets hidden><button type="button" data-sheet="plan" aria-pressed="true">${t('plan')}</button><button type="button" data-sheet="front" aria-pressed="false">${t('frontView')}</button><button type="button" data-sheet="side" aria-pressed="false">${t('side')}</button>${h.id === 'h186' ? `<button type="button" data-sheet="court" aria-pressed="false">${t('outline')}</button>` : ''}</div>
<div data-when="interior" hidden><button class="pill outline wide" type="button" id="wholeFloor">${icon('layers')}${t('wholeFloor')}</button><label class="check"><input type="checkbox" id="furniture" checked>${t('furniture')}</label><p class="notes" id="roomNote">${t('furnitureNote')}</p></div><p class="labelIntro flex"><span>${t('enterRoom')}</span>${floors && `<span id="floorName">${levelName(h, 0, k.lang)}</span>`}</p>${roomsList}</div>
<div data-when="structure" hidden><ul class="legend"><li style="--c:#d9d2bd">${t('columns')}</li><li style="--c:#d8883c">${t('belts')}</li><li style="--c:#77776f">${t('foundation')}</li><li style="--c:#7ba3a8">${t('slabs')}</li></ul><p class="notes">${t('structureNote')}</p></div>
<section class="pack"><div class="flex"><h2>${t('packages')}</h2><span class="prototype">${t('demoPrice')}</span></div><div class="packList" role="group" aria-label="${t('packages')}">${['turnkey', 'shell'].map((p, n) => `<button type="button" class="offer" data-pack="${p}" aria-pressed="${!n}"><span>${t(p)} · ${t(p + 'Note').toLowerCase()}</span><b data-amd="${P[p]}">${money(P[p])}</b><i>${icon('check')}</i></button>`).join('')}</div>${callButton(k, 'pill dark orderCall')}
<div class="openViews">${link(`${k.go('designer')}?project=${houseSlug(h)}`, icon('cube') + t('customise'), 'pill outline', ' id="customise"')}</div></section>
<section class="section" data-when="photo 3d interior"><div class="flex"><h2>${t('stone')}</h2><span data-stonename>${t(h.stone)}</span></div><div class="swatches">${Object.entries(stoneHex).map(([n, x]) => swatch('stone', n, x, t(n), n === h.stone, true)).join('')}</div></section>
${h.roof === 'flat' ? '' : `<section class="section" data-when="photo 3d"><div class="flex"><h2>${L(k, 'Տանիքի գույնը', 'Цвет крыши', 'Roof colour')}</h2><span data-roofname>${k.x(roofName.graphite)}</span></div><div class="swatches">${Object.entries(roofHexes).map(([n, x]) => swatch('roof', n, x, k.x(roofName[n]), n === 'graphite')).join('')}</div></section>`}
</aside></div>
<div class="wrap houseMore">${crumbs(k, path)}
<section class="aboutHouse"><div><h2>${c('about')}</h2><p class="big">${esc(k.L(h.story))}</p>${pending ? `<p class="notes">${t('areaNote')}</p>` : ''}</div><dl class="specs">${[...specs.slice(0, 1), ...(pending ? [] : [['size', `${num(h.width, k.lang)} × ${num(h.depth, k.lang)} ${t('m')}`]]), ...specs.slice(1), ['series', t(h.tier === 'premium' ? 'premium' : 'value')]].map(([a, b]) => `<div><dt>${t(a)}</dt><dd>${b}</dd></div>`).join('')}</dl></section>
${shots.length ? `<section><h2>${c('galleryTitle')}</h2><div class="gallery">${shots.map(n => `<figure><img src="${s}-${n}.webp" width="1200" height="800" loading="lazy" decoding="async" alt="${esc(name)}: ${k.x(shotName[n]).toLowerCase()}"><figcaption>${k.x(shotName[n])}</figcaption></figure>`).join('')}</div></section>` : ''}
<section id="plans"><h2>${c('drawings')}</h2>${pending ? '' : `<p class="notes">${L(k, 'Սենյակների ցանկում հատակի մակերեսն է ըստ էսքիզի՝ աստիճանների, միջանցքի և տանիքի տակի ցածր մասերի հետ միասին։ Ուստի սենյակների գումարը կարող է տարբերվել հարկի և տան մակերեսից։ Ճշգրիտ մակերեսները կհաշվի ճարտարապետը։', 'В списке комнат указана площадь пола по эскизу, вместе с лестницей, холлом и низкими местами под крышей. Поэтому сумма комнат может отличаться от площади этажа и дома. Точные площади рассчитает архитектор.', 'The room list shows floor area from the sketch, including the stairs, the hallway and low parts under the roof. The sum of the rooms can therefore differ from the area of the floor and of the house. The architect will calculate the exact areas.')}</p>`}${planBlock(k, h)}${h.id === 'h186' ? `<div class="floor"><div class="floorPlan">${courtSVG(k.lang)}</div></div>` : ''}<div class="fronts">${[['front', t('frontView')], ['side', t('side')]].map(([n, w]) => `<figure><img src="${s}-${n}.webp" width="1400" height="800" loading="lazy" decoding="async" alt="${esc(name)}: ${w.toLowerCase()}"><figcaption>${w}</figcaption></figure>`).join('')}</div><p class="notes">${t('planNote')}</p></section>
<section class="twoCol"><div><h2>${c('structure')}</h2><p>${c('structText')}</p><p class="notes">${t('structureNote')}</p></div></section>
<section><div class="flex"><h2>${t('packages')}</h2><span class="prototype">${t('demoPrices')}</span></div>${packages(k, P)}<p class="notes">${t('priceNote')}</p><div class="btnRow">${callButton(k, 'pill dark')}<button class="pill outline" type="button" data-open="callback">${t('callback')}</button></div></section>
<section><h2>${c('related')}</h2><div class="cards">${houses.filter(q => q !== h).map(q => [q, (q.form === h.form ? 0 : 120) + (q.tier === h.tier ? 0 : 40) + Math.abs(q.beds - h.beds) * 20 + Math.abs(P.turnkey - k.env.prices.houses[q.id].turnkey) / 1e6]).sort((a, b) => a[1] - b[1]).slice(0, 3).map(([q]) => card(k, q)).join('')}</div></section></div>`
  const data = [crumbData(k, path), { '@type': 'WebPage', name: title, description: desc, inLanguage: k.lang, url: k.env.origin + k.go(h.id), primaryImageOfPage: { '@type': 'ImageObject', url: k.env.origin + s + '.webp' }, about: { '@type': 'SingleFamilyResidence', name, description: k.L(h.story), image: k.env.origin + s + '.webp', numberOfBedrooms: h.beds, numberOfBathroomsTotal: h.baths, ...(pending ? {} : { floorSize: { '@type': 'QuantitativeValue', value: h.area, unitCode: 'MTK' } }) } }]
  return { path: routes[h.id][k.lang], html: page(k, { title, desc, alternates: routes[h.id], nav: 'catalogue', body, script: 'house', cls: 'housePage', image: `${s}-og.jpg`, data, json: { house: { id: h.id, slug: houseSlug(h) } } }) }
}

// ---- Designer, landings, contacts -----------------------------------------------------------
export function designer(k) {
  const { t, c } = k, path = [[t('designer'), k.go('designer')]]
  const body = `<div class="studioBar wrap"><div class="row">${link(k.go('catalogue'), icon('left') + t('catalogue'), 'lineBtn')}<h1 class="barTitle">${c('desH1')}</h1></div><div class="row"><button class="lineBtn" type="button" id="undo" disabled>${icon('undo')}<span>${t('undo')}</span></button><button class="lineBtn" type="button" id="save">${icon('save')}<span>${t('saveDesign')}</span></button><button class="lineBtn" type="button" id="restore">${icon('refresh')}<span>${t('restore')}</span></button><button class="lineBtn" type="button" id="reset">${icon('close')}<span>${t('resetDesign')}</span></button></div></div>
<div class="studio designer" id="studio" data-mode="3d"><div id="stage"><div id="model"></div><div id="planStage" hidden></div>${stageTools(k, [['3d', t('outside')], ['interior', t('inside')], ['plan', t('plan')], ['structure', t('structure')]])}</div>
<aside id="properties"><div id="priceBar"></div><nav id="jump" aria-label="${t('sections')}"></nav><div id="panel"><noscript><p>${c('desDesc')}</p></noscript></div></aside></div>
<div class="wrap houseMore">${crumbs(k, path)}<section class="aboutHouse"><div><h2>${c('way2')}</h2><p class="big">${c('desDesc')}</p><p>${c('desAbout')}</p></div><div class="btnRow">${callButton(k, 'pill dark')}${more(k.go('catalogue'), t('allHouses'))}${more(k.go('land-cost'), k.L(landings.find(p => p.id === 'cost').nav))}</div></section></div>`
  return { path: routes.designer[k.lang], html: page(k, { title: c('desTitle'), desc: c('desDesc'), alternates: routes.designer, nav: 'designer', body, script: 'designer', cls: 'designerPage', data: [crumbData(k, path), { '@type': 'WebApplication', name: c('desH1'), url: k.env.origin + k.go('designer'), applicationCategory: 'DesignApplication', operatingSystem: 'Web', inLanguage: k.lang, isAccessibleForFree: true }] }) }
}
export function landing(k, p) {
  const { t } = k, h1 = k.L(p.h1), path = [[h1, k.go('land-' + p.id)]]
  const use = {
    packages: () => packages(k), steps: () => `<div class="stepsOpen">${stepList(k, true)}</div>`, designer: () => `<p>${link(k.go('designer'), icon('cube') + t('create3d'), 'pill dark')}</p>`, houses: () => `<div class="cards">${p.show.map(id => card(k, byId(id))).join('')}</div><p>${more(k.go('catalogue'), t('allHouses'))}</p>`,
    prices: () => `<div class="popScroll"><table class="priceTable"><thead><tr><th>${t('projects')}</th><th>${t('area')}</th><th>${t('storeys')}</th><th>${t('turnkey')}</th><th>${t('shell')}</th></tr></thead><tbody>${[...houses].sort((a, b) => k.env.prices.houses[a.id].turnkey - k.env.prices.houses[b.id].turnkey).map(h => `<tr><th scope="row">${link(k.go(h.id), esc(k.L(h.name)))}</th><td>${k.areaOf(h)}</td><td>${t(h.form)}</td><td>${k.price(k.env.prices.houses[h.id].turnkey)}</td><td>${k.price(k.env.prices.houses[h.id].shell)}</td></tr>`).join('')}</tbody></table></div><p class="notes">${t('priceNote')}</p>`
  }
  const body = `<section class="landHero"><div class="landPhoto">${k.pic(byId(p.image), '100vw', { first: true })}</div><div class="wrap">${crumbs(k, path)}<h1>${h1}</h1><p>${k.L(p.lead)}</p><div class="heroActions">${callButton(k, 'pill opaque')}${link(k.go('designer'), icon('cube') + t('create3d'), 'pill glass')}</div></div></section>
<div class="wrap article">${p.blocks.map(b => `<section><h2>${k.L(b.h)}</h2>${b.p ? `<p class="text">${k.L(b.p)}</p>` : ''}${b.list ? `<ul class="dash">${b.list.map(v => `<li>${k.L(v)}</li>`).join('')}</ul>` : ''}${b.use ? use[b.use]() : ''}</section>`).join('')}
<section class="faq"><h2>${L(k, 'Հաճախ տրվող հարցեր', 'Частые вопросы', 'Common questions')}</h2>${p.faq.map(([q, a]) => `<details><summary><span>${k.L(q)}</span>${icon('plus')}</summary><p>${k.L(a)}</p></details>`).join('')}</section>
<nav class="also" aria-label="${t('services')}">${landings.filter(q => q !== p).map(q => more(k.go('land-' + q.id), k.L(q.nav))).join('')}</nav></div>`
  const data = [crumbData(k, path), { '@type': 'Service', name: h1, description: k.L(p.desc), serviceType: k.L(p.nav), provider: business(k), areaServed: { '@type': 'Country', name: L(k, 'Հայաստան', 'Армения', 'Armenia') }, url: k.env.origin + k.go('land-' + p.id) }, { '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: k.L(q), acceptedAnswer: { '@type': 'Answer', text: k.L(a) } })) }]
  return { path: routes['land-' + p.id][k.lang], html: page(k, { title: k.L(p.title), desc: k.L(p.desc), alternates: routes['land-' + p.id], body, over: true, cls: 'landPage', image: k.asset(`houses/${houseSlug(byId(p.image))}-og.jpg`), data }) }
}
// The request form. "short" is the call-back dialog, the full one lives on the contact page.
export function requestForm(k, short) {
  const { t } = k, id = f => (short ? 'cb-' : 'rq-') + f.id
  const row = f => `<div class="field f-${f.id}"><label${f.type === 'choice' ? '' : ` for="${id(f)}"`}>${k.L(f.label)}${f.required ? '' : ` <small>${t('optional')}</small>`}</label>${f.type === 'choice' ? `<div class="segment wrapSeg" role="radiogroup" aria-label="${k.L(f.label)}">${f.options.map(o => `<label><input type="radio" name="${f.id}" value="${o.id}"><span>${k.L(o.label)}</span></label>`).join('')}</div>` : f.type === 'textarea' ? `<textarea id="${id(f)}" name="${f.id}" rows="3" maxlength="1500"></textarea>` : `<input id="${id(f)}" name="${f.id}" type="${f.type}" maxlength="120"${f.required ? ' required' : ''}${f.autocomplete ? ` autocomplete="${f.autocomplete}"` : ''}${f.placeholder ? ` placeholder="${f.placeholder}"` : ''}>`}<p class="err" hidden></p></div>`
  return `<form class="request" data-request="${short ? 'callback' : 'contact'}" novalidate>${contactFields.filter(f => !short || ['name', 'phone'].includes(f.id)).map(row).join('')}<input type="checkbox" name="botcheck" class="vh" tabindex="-1" autocomplete="off" aria-hidden="true"><label class="check attach" hidden><input type="checkbox" name="attach" checked><span></span></label><button class="pill dark wide" type="submit">${icon('send')}<span>${t('send')}</span></button><p class="formNote" role="status"></p></form>`
}
export function contacts(k) {
  const { t, c } = k, path = [[t('contacts'), k.go('contacts')]]
  const body = `<div class="wrap head">${crumbs(k, path)}<h1>${c('conH1')}</h1><p class="big">${c('conText')}</p></div><div class="wrap contactGrid"><div class="contactCards"><a class="contactCard" href="tel:${site.tel}">${icon('phone')}<span><small>${t('call')}</small>${site.phone}</span></a><a class="contactCard" href="mailto:${site.email}">${icon('mail')}<span><small>${t('write')}</small>${site.email}</span></a><div class="contactCard">${icon('pin')}<span><small>${site.name}</small>${site.city[k.lang]}</span></div>${socialLinks(t, true)}</div><section class="formBox"><h2>${t('formTitle')}</h2><p>${t('formText')}</p>${requestForm(k)}</section></div>`
  return { path: routes.contacts[k.lang], html: page(k, { title: c('conTitle'), desc: c('conDesc'), alternates: routes.contacts, nav: 'contacts', body, data: [crumbData(k, path), business(k)] }) }
}
export function notFound(k) {
  const { t, c } = k
  const body = `<div class="wrap head lost"><p class="tag">404</p><h1>${c('nfTitle')}</h1><p class="big">${c('nfText')}</p><div class="btnRow">${more(k.go('catalogue'), t('allHouses'), 'pill dark')}${more(k.go('renovation'), t('renovation'))}${link(k.go('designer'), icon('cube') + t('create3d'), 'pill outline')}</div></div>`
  return { path: '/404.html', html: page(k, { title: `${c('nfTitle')} | ${site.name}`, desc: c('nfText'), body, noindex: true }) }
}
export function admin(k) {
  return { path: '/admin/', html: page(k, { title: `Цены | ${site.name}`, desc: 'Редактирование цен', body: '<div class="wrap adminWrap" id="admin"></div>', script: 'admin', noindex: true, bare: true, cls: 'adminPage' }) }
}
