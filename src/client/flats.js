// Apartment catalogue: the filters work together. The choice is kept after # so it can be shared and survives "back",
// while search engines see a single address.
import { $, $$, base, esc, icon, lang, t, toast } from './common.js'
import { words } from '../renovation/model.js'
import { styles } from '../renovation/view.js'

const box = $('#rCards'), cards = $$('.rCard', box), w = words(t, lang), step = 9, blank = { city: '', company: '', project: '', beds: '', scope: '', q: '', plans: '', n: '' }
const f = { ...blank }, form = $('.rFinder'), pics = base + 'assets/renovation/', lists = { company: $$('[data-f=company] option').slice(1).map(o => o.value), project: $$('[data-f=project] option').slice(1).map(o => o.value) }
let all = null, loading = null
const load = () => loading ??= fetch(`${base}assets/data/flats-${lang}.json`).then(r => { if (!r.ok) throw Error(r.status); return r.json() }).then(d => { const key = s => s.toLowerCase().replace(/[\s.,–\-_/'՝։]+/g, ''); for (const p of d) p.find = key(p.find); all = d }).catch(() => { loading = null; toast(t('loadError')) })
const clean = s => s.toLowerCase().replace(/[\s.,–\-_/'՝։]+/g, ''), fits = v => f.beds === '' || String(v[0]) === f.beds
const match = (p, skip) => (!f.city || p.city === f.city) && (skip === 'company' || !f.company || p.company === f.company) && (skip || !f.project || p.name === f.project) && (!f.scope || p.scope === f.scope) && p.vs.some(fits) && (!f.q || p.find.includes(clean(f.q)))
const picture = (key, alt) => `<picture><source type="image/avif" srcset="${pics}interiors/${key}-480.avif 480w, ${pics}interiors/${key}.avif 785w" sizes="(max-width:590px) 92vw, (max-width:980px) 45vw, 30vw"><img src="${pics}interiors/${key}.webp" alt="${esc(alt)}" loading="lazy" decoding="async"></picture>`
const link = (p, i, extra = '') => p.url + (i || extra ? '#' + [i ? 'v=' + (i + 1) : '', extra].filter(Boolean).join('&') : '')

// A single result is shown large, with the three styles at once.
function spot(p) {
  const i = p.vs.findIndex(fits), v = p.vs[i], n = p.vs.filter(fits).length, plan = f.plans && v[3]
  return `<article class="aSpot"><a class="aSpotPic${plan ? ' aSpotPlan' : ''}" href="${link(p, i, plan ? 't=plan' : '')}" aria-label="${esc(p.name)}">${plan ? `<img src="${pics}${v[3]}" alt="">` : picture(v[2][p.style], `${p.name} · ${styles[p.style]}`)}<span>${plan ? t(p.scope === 'floor' ? 'aFloorPlan' : 'aFlat') : styles[p.style]}</span></a>
<div class="aSpotMeta"><small>${p.town} · ${esc(p.company)}</small><h3>${esc(p.name)}</h3><p>${icon('layers')}${n === 1 ? [v[1] ? `${w.number(v[1])} ${t('m2')}` : '', w.beds(v[0])].filter(Boolean).join(' · ') : `${t('aOptions')} · ${n}`}</p>
<div class="aSpotStyles">${styles.map((s, j) => `<a href="${link(p, i, 's=' + (j + 1))}"><img src="${pics}interiors/${v[2][j]}-160.webp" alt="" width="160" height="99"><span>${s}</span></a>`).join('')}</div>
<div class="aSpotLinks"><a class="pill dark" href="${link(p, i)}">${icon('photo')}${t('aPhotos')}</a><a class="pill outline" href="${link(p, i, 't=3d')}">${icon('cube')}3D</a><a class="pill outline" href="${link(p, i, 't=plan')}">${icon('layers')}${t('aPlan')}</a></div></div></article>`
}
function paint(save) {
  const limit = f.n === 'all' ? 999 : +f.n || step, hits = all ? all.map((p, i) => match(p) ? i : -1).filter(i => i >= 0) : cards.map((c, i) => i), one = all && hits.length === 1, seen = new Set(hits.slice(0, limit))
  cards.forEach((c, i) => {
    c.hidden = one || !seen.has(i); if (!all || c.hidden) return
    const p = all[i], list = p.vs.filter(fits), at = p.vs.findIndex(fits), v = p.vs[at], many = p.vs.length > 1, plan = f.plans && v[3], state = at + '/' + f.plans
    $('a', c).href = link(p, at, plan ? 't=plan' : '')
    $('[data-info]', c).textContent = !many ? [w.beds(v[0]), v[1] ? `${w.number(v[1])} ${t('m2')}` : ''].filter(Boolean).join(' · ') : f.beds === '' ? `${t('aOptions')} · ${p.vs.length}` : `${w.beds(+f.beds)} · ${list.length}`
    if ((c.dataset.state || '0/') === state) return
    c.dataset.state = state; const paper = $('.rPaper', c), small = $('small', paper).outerHTML
    paper.classList.toggle('rStill', !plan)
    paper.innerHTML = plan ? `<img loading="lazy" decoding="async" src="${pics}${v[3]}" alt="${t('aPlan')} · ${esc(p.name)}"><span>${t(p.scope === 'floor' ? 'aFloorPlan' : 'aFlat')}</span>${small}` : `${picture(v[2][p.style], `${p.name} · ${styles[p.style]}`)}<span>${styles[p.style]}</span>${small}`
  })
  const big = $('#rSpot'); big.hidden = !one; big.innerHTML = one ? spot(all[hits[0]]) : ''
  for (const e of $$('[data-n]')) e.textContent = hits.length
  $('#rStatus').textContent = save ? `${t('aShow')}: ${hits.length}` : ''
  $('#rZero').hidden = hits.length > 0; const rest = hits.length - limit, more = $('#rMore'); more.hidden = rest <= 0
  $('[data-r=more] span').textContent = `${t('aMore')} · ${Math.min(step, rest)}`; $('[data-r=all]').textContent = `${t('aAllResults')} (${hits.length})`
  for (const b of $$('[data-r^=scope]')) b.setAttribute('aria-pressed', b.dataset.r.slice(6) === f.scope)
  const view = $('[data-r=plans]'); if (view) { view.setAttribute('aria-pressed', !!f.plans); $('span', view).textContent = t(f.plans ? 'aInteriors' : 'aDrawings'); $('svg', view).outerHTML = icon(f.plans ? 'photo' : 'layers') }
  // Lists offer only what exists in the chosen town or belongs to the chosen developer.
  if (all) for (const k of ['company', 'project']) { const have = new Set(all.filter(p => (!f.city || p.city === f.city) && (k === 'company' || !f.company || p.company === f.company)).map(p => k === 'company' ? p.company : p.name)); $(`[data-f=${k}]`).innerHTML = `<option value="">${t('aAny')}</option>` + lists[k].filter(v => have.has(v)).map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('') }
  for (const s of $$('[data-f]')) s.value = f[s.dataset.f]
  const q = $('#rSearch'); if (q.value !== f.q && document.activeElement !== q) q.value = f.q
  if (save) { const p = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== '')); history.replaceState(null, '', location.pathname + location.search + (p.size ? '#' + p : '')) }
}
async function set(change) { Object.assign(f, change); await load(); if (!all) Object.assign(f, blank); paint(true) }
const show = () => $('#browse').scrollIntoView({ block: 'start' })

form.addEventListener('pointerenter', load, { once: true }); form.addEventListener('focusin', load, { once: true })
document.addEventListener('change', e => { const k = e.target.dataset.f; if (k) set({ [k]: e.target.value, n: '', ...(k === 'city' ? { company: '', project: '' } : k === 'company' ? { project: '' } : {}) }) })
let typing; $('#rSearch').addEventListener('input', e => { clearTimeout(typing); typing = setTimeout(() => set({ q: e.target.value, n: '' }), 120) })
$('#rSearch').addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(typing); set({ q: e.target.value, n: '' }).then(() => { const a = $('#rSpot a'); if (a) location.href = a.href }) } })
document.addEventListener('click', e => {
  const b = e.target.closest('[data-r]'); if (!b) return
  const [act, v] = b.dataset.r.split(':')
  if (act === 'scope') set({ scope: v, n: '' })
  if (act === 'plans') set({ plans: f.plans ? '' : '1' })
  if (act === 'clear') { $('#rSearch').value = ''; set(blank) }
  if (act === 'results') show()
  if (act === 'more' || act === 'all') { const at = cards.filter(c => !c.hidden).length; set({ n: act === 'all' ? 'all' : String((+f.n || step) + step) }).then(() => $('a', cards.filter(c => !c.hidden)[at])?.focus({ preventScroll: true })) }
})
// #city=yerevan&beds=2 restores a choice. Plain anchors such as #find stay anchors.
function restore() {
  const q = new URLSearchParams(location.hash.slice(1)), known = Object.keys(blank).filter(k => q.get(k))
  if (!known.length) return false
  Object.assign(f, blank, Object.fromEntries(known.map(k => [k, q.get(k)]))); if (!/^(\d+|all)$/.test(f.n)) f.n = ''
  load().then(() => { if (all) { if (!all.some(p => p.city === f.city)) f.city = ''; if (!lists.company.includes(f.company)) f.company = ''; if (!lists.project.includes(f.project)) f.project = ''; paint() } }); return true
}
// Firefox and Safari put old values back into the lists on reload.
if (!restore()) for (const s of $$('[data-f]')) s.value = ''
window.addEventListener('hashchange', restore)
