// Shared parts of every page: head, header, footer, pictures, cards.
import { site } from '../data/site.js'
import { houses, areaPending } from '../data/houses.js'
import { landings } from '../i18n/landings.js'
import { copy } from '../i18n/copy.js'
import { translator } from '../i18n/ui.js'
import { esc, langs, money, pick } from '../lib/i18n.js'
import { socialLinks, socialUrls } from '../lib/social.js'
import { icon } from '../lib/icons.js'
import { routes, houseSlug } from './routes.js'

const at = { hy: 0, ru: 1, en: 2 }
export const langName = { hy: 'Հայերեն', ru: 'Русский', en: 'English' }, langShort = { hy: 'ՀԱՅ', ru: 'РУС', en: 'ENG' }, ogLocale = { hy: 'hy_AM', ru: 'ru_RU', en: 'en_US' }

// Everything a template needs for one language.
export function context(lang, env) {
  const t = translator(lang, env.prices), c = k => copy[k][at[lang]], x = v => v[at[lang]], url = p => env.base + p.replace(/^\//, ''), go = key => url(routes[key][lang])
  const asset = p => url('assets/' + p)
  const areaOf = h => areaPending.has(h.id) ? t('pending') : `${h.area} ${t('m2')}`
  const imgAlt = h => ({ hy: `${h.name.hy} · ${t(h.form)}, ${t(h.stone).toLowerCase()}`, ru: `${h.name.ru} · проект дома, ${t(h.form).toLowerCase()}, ${t(h.stone).toLowerCase()}`, en: `${h.name.en} · house design, ${t(h.form).toLowerCase()}, ${t(h.stone).toLowerCase()}` })[lang]
  const pic = (h, sizes, o = {}) => {
    const s = asset(`houses/${houseSlug(h)}`)
    return `<picture><source type="image/avif" srcset="${s}-760.avif 760w, ${s}.avif 1360w" sizes="${sizes}"><img src="${s}-760.webp" srcset="${s}-480.webp 480w, ${s}-760.webp 760w, ${s}.webp 1360w" sizes="${sizes}" width="1360" height="907" alt="${esc(o.alt ?? imgAlt(h))}"${o.first ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"></picture>`
  }
  const price = v => `<strong data-amd="${v}">${money(v)}</strong>`
  return { lang, t, c, x, env, url, go, asset, areaOf, pic, price, imgAlt, L: v => pick(v, lang) }
}
export const link = (href, body, cls = '', extra = '') => `<a href="${href}"${cls ? ` class="${cls}"` : ''}${extra}>${body}</a>`
export const callButton = (k, cls = 'pill dark wide') => `<a class="${cls}" href="tel:${site.tel}">${icon('phone')}<span>${k.t('callOrder')}</span></a>`

export function card(k, h, first) {
  const { t } = k, P = k.env.prices.houses[h.id], href = k.go(h.id)
  return `<article class="card" data-id="${h.id}" data-tier="${h.tier}" data-form="${h.form}" data-area="${areaPending.has(h.id) ? '' : h.area}" data-beds="${h.beds}" data-price="${P.turnkey}">
<div class="cardPic"><a href="${href}" tabindex="-1" aria-hidden="true">${k.pic(h, '(max-width:590px) 92vw, (max-width:980px) 45vw, 30vw', { first })}</a><a class="badge" href="${href}#3d" aria-label="${esc(k.L(h.name))} · 3D">${icon('cube')}3D</a><button class="orb floatBtn" type="button" data-fav="${h.id}" aria-pressed="false" aria-label="${esc(t('save'))}: ${esc(k.L(h.name))}">${icon('heart')}</button></div>
<div class="cardMeta ${h.tier}"><span>${t(h.tier === 'premium' ? 'premium' : 'valueSeries')}</span><button class="lineBtn" type="button" data-compare="${h.id}" aria-pressed="false">${icon('compare')}<span>${t('compare')}</span></button></div>
<h3 class="cardTitle"><a href="${href}">${esc(k.L(h.name))}</a><span${areaPending.has(h.id) ? ' class="soft"' : ''}>${k.areaOf(h)}</span></h3>
<div class="cardStats"><span>${icon('levels')}${t(h.form)}</span><span title="${t('beds')}">${icon('bed')}${h.beds}<i class="vh"> ${t('beds')}</i></span><span title="${t('baths')}">${icon('bath')}${h.baths}<i class="vh"> ${t('baths')}</i></span></div>
<div class="sampleMoney"><b>${t('demoPrices')}</b><div><span>${t('turnkey')}<small>${t('turnkeyNote')}</small></span>${k.price(P.turnkey)}</div><div><span>${t('shell')}<small>${t('shellNote')}</small></span>${k.price(P.shell)}</div></div>
</article>`
}
export const crumbs = (k, items) => `<nav class="crumbs" aria-label="breadcrumb"><ol>${[[k.t('home'), k.go('home')], ...items].map(([n, u], i, a) => i < a.length - 1 ? `<li>${link(u, esc(n))}</li>` : `<li aria-current="page">${esc(n)}</li>`).join('')}</ol></nav>`
export const crumbData = (k, items) => ({ '@type': 'BreadcrumbList', itemListElement: [[k.t('home'), k.go('home')], ...items].map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: k.env.origin + u })) })
export const business = k => ({
  '@type': 'HomeAndConstructionBusiness', '@id': k.env.origin + k.env.base + '#company', name: site.name, url: k.env.origin + k.env.base, telephone: site.tel, email: site.email, ...(socialUrls.length ? { sameAs: socialUrls } : {}), logo: k.env.origin + k.asset('img/brand/icon-512.png'), image: k.env.origin + k.asset('img/og-image.jpg'),
  address: { '@type': 'PostalAddress', ...(site.streetAddress ? { streetAddress: site.streetAddress } : {}), addressLocality: site.locality[k.lang], addressCountry: 'AM' }, areaServed: { '@type': 'Country', name: { hy: 'Հայաստան', ru: 'Армения', en: 'Armenia' }[k.lang] }, knowsLanguage: ['hy', 'ru', 'en']
})

const logo = (k, cls = 'mark') => `<a href="${k.go('home')}" class="${cls}" aria-label="${site.name}"><img src="${k.asset('img/brand/logo.svg')}" width="1132" height="232" alt="${site.name}"></a>`
function header(k, o) {
  const { t } = k, nav = [['houses', k.go('catalogue'), 'catalogue'], ['navFlats', k.go('renovation'), 'renovation'], ['designer', k.go('designer'), 'designer'], ['process', k.go('catalogue') + '#process', ''], ['contacts', k.go('contacts'), 'contacts']] // ui: houses navFlats
  const alt = l => o.alternates ? k.url(o.alternates[l]) : k.url(routes.home[l])
  return `<header class="top${o.over ? ' over' : ' solid'}"><div class="wrap topRow">${logo(k)}
<nav class="mainNav" aria-label="${t('menu')}">${nav.map(([n, u, id]) => link(u, t(n), '', o.nav === id && id ? ' aria-current="page"' : '')).join('')}</nav>
<div class="tools"><button class="lineBtn saveNav" type="button" data-open="favourites" aria-label="${t('favourites')}">${icon('heart')}<span data-favcount hidden></span></button>
<details class="langs"><summary aria-label="${t('language')}: ${langName[k.lang]}">${langShort[k.lang]}${icon('down')}</summary><div>${langs.map(l => `<a href="${alt(l)}" hreflang="${l}" lang="${l}" data-lang${l === k.lang ? ' aria-current="true"' : ''}>${langName[l]}</a>`).join('')}</div></details>
<a class="pill ${o.over ? 'glass' : 'dark'} callTop" href="tel:${site.tel}">${icon('phone')}${site.phone}</a>
<button class="lineBtn" id="menuBtn" type="button" data-open="menu" aria-label="${t('menu')}">${icon('menu')}</button></div></div></header>`
}
function footer(k) {
  const { t } = k
  return `<footer><div class="wrap foot"><div class="footGrid"><div>${logo(k)}<p>${icon('pin')}${site.city[k.lang]}</p></div>
<div><p class="fh">${t('pages')}</p><ul>${[['projects', 'catalogue'], ['renovation', 'renovation'], ['designer', 'designer'], ['contacts', 'contacts']].map(([n, r]) => `<li>${link(k.go(r), t(n))}</li>`).join('')}${Object.keys(copy.cats).map(c => `<li>${link(k.go('cat-' + c), k.x(copy.cats[c].title))}</li>`).join('')}</ul></div>
<div><p class="fh">${t('services')}</p><ul>${landings.map(p => `<li>${link(k.go('land-' + p.id), k.L(p.nav))}</li>`).join('')}<li>${link(k.go('renovation'), t('renovation'))}</li></ul></div>
<div class="contacts"><a href="tel:${site.tel}">${site.phone}</a><a href="mailto:${site.email}">${site.email}</a><button class="pill glass" type="button" data-open="callback">${icon('phone')}${t('callback')}</button></div></div>
<div class="fine"><span>© <span data-year>${new Date().getFullYear()}</span> ${site.name}. ${t('rights')}</span>${socialLinks(t)}<a href="#top" class="lineBtn">${t('up')}${icon('up')}</a></div></div></footer>`
}
// o: { title, desc, alternates, image, body, script, nav, over, noindex, follow, styles:[extra css], data:[json-ld], json:{id:value} }
export function page(k, o) {
  const { lang, env } = k, abs = p => env.origin + p, self = o.alternates ? k.url(o.alternates[lang]) : null, index = env.live && !o.noindex, image = abs(o.image || k.asset('img/og-image.jpg')), graph = (o.data || []).filter(Boolean)
  return `<!doctype html>
<html lang="${lang}" data-base="${env.base}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.desc)}">
<meta name="robots" content="${index ? 'index, follow, max-image-preview:large' : env.live && o.follow ? 'noindex, follow' : 'noindex, nofollow'}">
${self ? `<link rel="canonical" href="${abs(self)}">
${langs.map(l => `<link rel="alternate" hreflang="${l}" href="${abs(k.url(o.alternates[l]))}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${abs(k.url(o.alternates.hy))}">
<meta property="og:url" content="${abs(self)}">` : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="${site.name}"><meta property="og:title" content="${esc(o.title)}"><meta property="og:description" content="${esc(o.desc)}">
<meta property="og:image" content="${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="${ogLocale[lang]}">${langs.filter(l => l !== lang).map(l => `<meta property="og:locale:alternate" content="${ogLocale[l]}">`).join('')}
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#233d31"><meta name="format-detection" content="telephone=no">
<link rel="icon" href="${k.asset('img/brand/favicon.ico')}" sizes="32x32"><link rel="icon" href="${k.asset('img/brand/favicon.svg')}" type="image/svg+xml"><link rel="apple-touch-icon" href="${k.asset('img/brand/apple-touch-icon.png')}"><link rel="manifest" href="${k.asset('img/brand/site.webmanifest')}">
${o.preload || ''}${['css', ...(o.styles || [])].map(n => `<link rel="stylesheet" href="${k.asset(env.files[n])}">`).join('')}
${graph.length ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body id="top" class="${o.cls || ''}">
<a class="skip" href="#main">${k.t('skip')}</a>
${o.bare ? '' : header(k, o)}
<main id="main">
${o.body}
</main>
${o.bare || o.noFooter ? '' : footer(k)}
<script type="application/json" id="ui">${JSON.stringify(env.words(o.script || 'site', lang)).replace(/</g, '\\u003c')}</script>
${Object.entries(o.json || {}).map(([id, v]) => `<script type="application/json" id="${id}">${JSON.stringify(v).replace(/</g, '\\u003c')}</script>`).join('')}
<script type="module" src="${k.asset(env.files[o.script || 'site'])}"></script>
</body>
</html>
`
}
