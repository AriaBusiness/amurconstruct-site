// Behaviour shared by every page: storage, dialogs, favourites, comparison, request form.
import { esc, money } from '../lib/i18n.js'
import { icon } from '../lib/icons.js'
import { socialLinks } from '../lib/social.js'
import { site } from '../data/site.js'
import { cleanPhone, plural, validEmail, validPhone } from '../lib/check.js'

export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
export const lang = document.documentElement.lang, base = document.documentElement.dataset.base || '/'
export const json = id => { try { return JSON.parse($('#' + id).textContent) } catch { return null } }
const words = json('ui') || {}
export const t = k => words[k] ?? k
export { esc, money, icon, plural }

const memory = {}
export const read = (k, d) => { try { return JSON.parse(localStorage.getItem('amur:' + k)) ?? memory[k] ?? d } catch { return memory[k] ?? d } }
export const store = (k, v) => { memory[k] = v; try { v == null ? localStorage.removeItem('amur:' + k) : localStorage.setItem('amur:' + k, JSON.stringify(v)); return true } catch { return false } }

let toastTimer
export function toast(text) {
  let e = $('#toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.append(e) }
  e.textContent = text; e.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { e.hidden = true }, 3200)
}
export function dialog(title, html, cls = '') {
  $('#popup')?.remove()
  const d = document.createElement('dialog'); d.id = 'popup'; d.className = cls; d.setAttribute('aria-label', title)
  d.innerHTML = `<div class="flex modalTitle"><h2>${title}</h2><button class="orb" type="button" data-close aria-label="${t('close')}">${icon('close')}</button></div><div class="modalBody">${html}</div>`
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close() })
  d.addEventListener('close', () => { document.documentElement.classList.remove('lock'); d.remove() })
  document.body.append(d); document.documentElement.classList.add('lock'); d.showModal()
  return d
}

// ---- Favourites and comparison --------------------------------------------------------------
let list = null
export const catalogue = () => list ??= fetch(`${base}assets/data/houses-${lang}.json`).then(r => { if (!r.ok) throw Error(r.status); return r.json() }).catch(e => { list = null; throw e })
const favs = () => read('favourites', []), comp = () => read('compare', [])
export function paint() {
  const f = favs(), c = comp()
  for (const b of $$('[data-fav]')) { const on = f.includes(b.dataset.fav); b.setAttribute('aria-pressed', on); b.classList.toggle('liked', on) }
  for (const b of $$('[data-compare]')) { const on = c.includes(b.dataset.compare); b.setAttribute('aria-pressed', on); const s = $('span', b); if (s) s.textContent = t(on ? 'compared' : 'compare') }
  for (const e of $$('[data-favcount]')) { e.textContent = f.length; e.hidden = !f.length }
  dock(c); $('#popup')?.refresh?.()
}
async function dock(c) {
  let e = $('#compareDock')
  if (!c.length) return e?.remove()
  const all = await catalogue().catch(() => null); if (!all || JSON.stringify(c) !== JSON.stringify(comp())) return
  if (!(e = $('#compareDock'))) { e = document.createElement('div'); e.id = 'compareDock'; document.body.append(e) }
  e.innerHTML = c.map(id => all.find(h => h.id === id)).filter(Boolean).map(h => `<button class="compareTile" type="button" data-compare="${h.id}" aria-pressed="true" aria-label="${t('remove')}: ${esc(h.name)}"><img src="${h.img}" alt="" width="43" height="43">${icon('close')}</button>`).join('') + (c.length > 1 ? `<button class="pill opaque" type="button" data-open="compare">${t('compare')}</button>` : `<span class="lineBtn">${t('compareMore')}</span>`) + `<button class="orb" type="button" data-clearcompare aria-label="${t('clear')}">${icon('close')}</button>`
}
// A dialog whose list follows every change, also one made in another tab. The focus stays near its place.
async function live(kind, d, html) {
  let seen = null
  d.refresh = async () => {
    const now = JSON.stringify(read(kind, [])); if (now === seen) return
    seen = now; const s = await html(d).catch(() => null); if (!s || !d.isConnected || now !== seen) return
    const body = $('.modalBody', d), old = $$('button,a', body), at = old.indexOf(document.activeElement)
    body.innerHTML = s; paint()
    if (at >= 0 || !d.contains(document.activeElement)) { const next = $$('button', body); (next[Math.min(Math.floor(at / 2), next.length - 1)] || $('[data-close]', d)).focus() }
  }
  await d.refresh()
}
const loadFailed = kind => dialog(t(kind === 'compare' ? 'compareTitle' : 'favourites'), `<p>${t('loadError')}</p><div class="btnRow"><button class="pill dark" type="button" data-open="${kind}">${t('retry')}</button></div>`)
const openers = {
  async favourites() {
    if (favs().length) await catalogue()
    live('favourites', dialog(t('favourites'), ''), async () => {
      const f = favs(), all = f.length ? await catalogue() : []
      return f.length ? `<div class="favList">${f.map(id => all.find(h => h.id === id)).filter(Boolean).map(h => `<div class="favItem"><a href="${h.url}"><img src="${h.img}" alt="" width="120" height="80"><span><b>${esc(h.name)}</b><small>${h.area} · ${h.form}</small><small>${money(h.turnkey)}</small></span></a><button class="orb" type="button" data-fav="${h.id}" aria-label="${t('unsave')}">${icon('heart')}</button></div>`).join('')}</div>` : `<p>${t('noFav')}</p>`
    })
  },
  async compare() {
    await catalogue()
    live('compare', dialog(t('compareTitle'), '', 'big'), async d => {
      const all = await catalogue(), h = comp().map(id => all.find(q => q.id === id)).filter(Boolean); if (h.length < 2) return d.close()
      const row = (n, f) => `<tr><th scope="row">${n}</th>${h.map(q => `<td>${f(q)}</td>`).join('')}</tr>`
      return `<div class="popScroll"><table class="compareTable"><tr><td></td>${h.map(q => `<th scope="col"><a href="${q.url}"><img src="${q.img}" alt="" width="480" height="320">${esc(q.name)}</a></th>`).join('')}</tr>${row(t('area'), q => q.area)}${row(t('storeys'), q => q.form)}${row(t('beds'), q => q.beds)}${row(t('baths'), q => q.baths)}${row(t('stone'), q => q.stone)}${row(t('roof'), q => q.roof)}${row(t('series'), q => q.series)}${row(`${t('turnkey')}<small>${t('demoPrice')}</small>`, q => `<b>${money(q.turnkey)}</b>`)}${row(`${t('shell')}<small>${t('demoPrice')}</small>`, q => `<b>${money(q.shell)}</b>`)}${row('', q => `<a class="pill outline" href="${q.url}">${t('openHouse')}</a>`)}</table></div>`
    })
  },
  menu() {
    const nav = $$('.mainNav a').map(a => `<a href="${a.getAttribute('href')}" data-close>${a.textContent}</a>`).join('')
    dialog(t('menu'), `<nav class="mobileLinks">${nav}</nav><div class="contacts"><a class="contactCard" href="tel:${site.tel}">${icon('phone')}<span>${site.phone}</span></a><a class="contactCard" href="mailto:${site.email}">${icon('mail')}<span>${site.email}</span></a>${socialLinks(t, true)}</div>`) // ui: follow
  },
  callback() { dialog(t('formTitle'), `<p>${t('formText')}</p>${callbackForm()}`); wireForms() }
}
document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (!b) return
  const d = b.dataset
  if (d.fav) { const f = favs(), on = f.includes(d.fav); store('favourites', on ? f.filter(x => x !== d.fav) : [...f, d.fav]); paint(); toast(t(on ? 'unsaved' : 'saved')) }
  else if (d.compare) { const c = comp(); if (c.includes(d.compare)) store('compare', c.filter(x => x !== d.compare)); else if (c.length > 2) return toast(t('compareLimit')); else store('compare', [...c, d.compare]); paint() }
  else if ('clearcompare' in d) { store('compare', []); paint() }
  else if (d.open) Promise.resolve(openers[d.open]?.()).catch(() => loadFailed(d.open))
  else if ('lang' in d) { try { localStorage.setItem('sah.lang', b.lang) } catch { /* private mode */ } if (location.search || location.hash) { e.preventDefault(); location.href = b.getAttribute('href') + location.search + location.hash } }
})
document.addEventListener('click', e => { for (const x of $$('details.langs[open]')) if (!x.contains(e.target)) x.open = false })
window.addEventListener('storage', () => { paint(); syncForms() })
document.addEventListener('visibilitychange', () => { if (!document.hidden) { paint(); syncForms() } })

// ---- Request form ---------------------------------------------------------------------------
const fieldNames = { name: { hy: 'Անուն', ru: 'Имя', en: 'Name' }, phone: { hy: 'Հեռախոս', ru: 'Телефон', en: 'Phone' } }
const callbackForm = () => `<form class="request" data-request="callback" novalidate>${['name', 'phone'].map(n => `<div class="field"><label for="cb-${n}">${fieldNames[n][lang]}</label><input id="cb-${n}" name="${n}" type="${n === 'phone' ? 'tel' : 'text'}" maxlength="120" required autocomplete="${n === 'phone' ? 'tel' : 'name'}"><p class="err" hidden></p></div>`).join('')}<input type="checkbox" name="botcheck" class="vh" tabindex="-1" autocomplete="off" aria-hidden="true"><label class="check attach" hidden><input type="checkbox" name="attach" checked><span></span></label><button class="pill dark wide" type="submit">${icon('send')}<span>${t('send')}</span></button><p class="formNote" role="status"></p></form>`
// What accompanies a request: the saved personal design or the house the visitor is looking at.
// The title is written in the language of the page, whatever language the design was made in.
export const designTitle = area => `${t('myHouse')}, ${area} ${t('m2')}`
let attachment = () => { const s = read('designText'), area = s?.area ?? s?.title?.match(/\d+/)?.[0]; return s?.text ? { title: area ? designTitle(area) : t('myHouse'), text: s.text } : null }
export const setAttachment = f => { attachment = f }
// Every form offers the latest version of the design, also after a change in another tab.
function syncForms() {
  for (const form of $$('form.request[data-ready]')) {
    const a = attachment(), box = $('.attach', form); if (!box) continue
    box.hidden = !a; $('span', box).textContent = a ? `${t('attached')} ${a.title}` : ''
  }
}
const rules = [['name', v => v.trim().length > 1, 'needName'], ['phone', validPhone, 'needPhone'], ['email', v => !v.trim() || validEmail(v), 'needEmail']] // ui: needName needPhone needEmail
function check(form, [name, ok, msg]) {
  const f = form.elements[name]; if (!f) return true
  const good = ok(f.value), err = $('.err', f.closest('.field')); err.id ||= f.id + '-err'
  err.hidden = good; err.textContent = good ? '' : t(msg); f.setAttribute('aria-invalid', !good)
  good ? f.removeAttribute('aria-describedby') : f.setAttribute('aria-describedby', err.id); return good
}
export function wireForms() {
  for (const form of $$('form.request:not([data-ready])')) {
    form.dataset.ready = 1
    const note = $('.formNote', form), say = (text, cls = '') => { note.className = 'formNote ' + cls; note.textContent = text }
    // After the first attempt a field is checked again as soon as it is corrected.
    for (const kind of ['input', 'focusout']) form.addEventListener(kind, e => {
      const r = rules.find(q => q[0] === e.target.name); if (r && e.target.hasAttribute('aria-invalid') && (kind === 'focusout' || e.target.getAttribute('aria-invalid') === 'true')) check(form, r)
      if (kind === 'input' && note.classList.contains('good')) say('')
    })
    form.addEventListener('submit', async e => {
      e.preventDefault()
      if (form.ariaBusy === 'true') return
      const f = form.elements, button = $('[type=submit]', form); say(''); syncForms()
      const wrong = rules.filter(r => !check(form, r)); if (wrong.length) return f[wrong[0][0]].focus()
      if (f.botcheck.checked) return
      const labels = { name: 'Имя', phone: 'Телефон', email: 'Email', contactWay: 'Связь', hasPlot: 'Участок', location: 'Где', timeline: 'Когда', comment: 'Комментарий' }, values = Object.fromEntries(new FormData(form)), kind = form.dataset.request, a = attachment()
      const text = Object.entries(labels).filter(([k]) => values[k]).map(([k, n]) => `${n}: ${k === 'phone' ? cleanPhone(values[k]) : values[k]}`).join('\n') + (a && values.attach ? `\n\n${a.text}` : '') + `\n\nСтраница: ${location.origin + location.pathname}\nЯзык: ${lang}`
      // Nothing can be edited while the request is on its way, so what is cleared afterwards is what was sent.
      const held = [...f].filter(x => x !== button && !x.disabled && !x.readOnly), hold = on => { form.ariaBusy = String(on); button.disabled = on; for (const x of held) if (/^(radio|checkbox)$/.test(x.type)) x.disabled = on; else x.readOnly = on }
      hold(true); say(t('sending')); let sent = false
      try {
        const r = await fetch(site.form.endpoint, { method: 'POST', signal: AbortSignal.timeout?.(30000), headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ access_key: site.form.key, subject: `${kind === 'callback' ? 'Заказ звонка' : 'Заявка с сайта'}: ${values.name.trim()}`, from_name: site.name, ...(values.email ? { replyto: values.email.trim() } : {}), message: text }) })
        // Only a clear "success" counts as sent. An empty or unreadable answer keeps the details in the form.
        const j = await r.json().catch(() => null); sent = r.ok && j?.success === true
        if (!sent) say(t(r.ok && j?.success !== false ? 'sendUnclear' : 'sendError'), 'bad')
      } catch (x) { say(t(x?.name === 'TimeoutError' ? 'sendUnclear' : 'sendError'), 'bad') }
      hold(false)
      if (sent) { form.reset(); for (const [n] of rules) f[n]?.removeAttribute('aria-invalid'); say(t('sent'), 'good') }
    })
  }
  syncForms()
}
paint(); wireForms()
