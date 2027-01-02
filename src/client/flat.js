// Viewer of one residential complex: pictures, 3D in three styles and the developer's drawing of the same apartment.
// The chosen apartment, style and tab are kept after # in the address: #v=3&s=2&t=3d
import { $, $$, base, esc, icon, json, lang, t } from './common.js'
import { frameRooms, scaled, sheetOf, types } from '../renovation/model.js'
import { album, factsHTML, firstState, hintText, looksHTML, modesHTML, partner, roomsHTML, shot, stageHTML, stripHTML, styles, tabsHTML, variant } from '../renovation/view.js'

const p = json('flat'), bank = json('bank'), looks = json('looks'), s = firstState(p), view = $('#rView'), stage = $('#rStage'), pics = base + 'assets/renovation/'
const c = { p, bank, t, lang, s, img: k => pics + 'interiors/' + k, file: f => pics + f }
const tabs = { photo: 'album', frame: 'frame', '3d': 'model', plan: 'plan' }, tabId = Object.fromEntries(Object.entries(tabs).map(([a, b]) => [b, a]))

// ---- 3D. One canvas and one graphics context for the whole visit, however many rooms are opened. ----
let engine = null, canvas = null, model = null, kept = null, seen = '', turn = 0, failed = false
const close = () => { if (model?.view) kept = model.view(); model?.destroy(); model = null }
const sorry = () => { let q = $('#rWait'); if (!q) { q = Object.assign(document.createElement('p'), { id: 'rWait', className: 'rWait' }); q.setAttribute('role', 'status'); ($('.aViewport', stage) || stage).append(q) } q.classList.add('bad'); q.textContent = t('aNo3d'); $('#rDrag')?.remove(); $('.rZoom', stage)?.replaceChildren(); $('.rLight', stage)?.remove() }
const ready = async () => { try { return engine ??= await import('../renovation/engine.js') } catch { return null } }
async function open3d() {
  const mine = ++turn, slot = $('#rCanvas')
  const key = [s.idx, s.room, +s.entry, +s.tilt].join('/'); if (key !== seen) kept = null; seen = key
  if (failed) return sorry()
  const ok = await ready(); if (mine !== turn) return; if (!ok) return sorry()
  if (canvas && canvas !== slot) { canvas.tabIndex = slot.tabIndex; canvas.setAttribute('aria-label', slot.getAttribute('aria-label')); slot.replaceWith(canvas) } else canvas = slot
  const v = variant(c), rooms = scaled(p, v)
  try {
    model = engine.openInterior(canvas, {
      rooms, room: s.room, day: s.day, style: s.style, level: v.level, entryView: s.entry, snapshot: s.tab === 'frame', view: kept, seed: p.id + '/' + s.idx, markers: s.doors && s.room < 0 ? $('#aGates') : null,
      design: Object.fromEntries(v.albums[s.style].map(k => [bank[k].r, bank[k].ref || k])), textures: { forest: pics + 'forest.webp', walnut: base + 'assets/tex/walnut.webp' },
      calm: () => !s.large, onLost: sorry, onRestored: () => paint()
    })
    // Without WebGL the engine draws a flat scheme of the rooms instead.
    if (model.fallback) { $('#rDrag')?.remove(); $('.rLight', stage)?.remove(); $('.rZoom', stage)?.replaceChildren(); $('#rHint').textContent = t('aNo3d'); $('#rWait')?.remove(); return }
    if (s.tilt && !kept) model.orbit?.()
    requestAnimationFrame(() => { if (mine === turn) $('#rWait')?.remove() })
  } catch (e) { model?.destroy?.(); model = null; failed = true; canvas = null; console.warn('3D:', e.message); if (mine === turn) sorry() }
}

// ---- Drawing of the current state -------------------------------------------------------------
function paint(o = {}) {
  close(); const is3d = s.tab === 'model' || s.tab === 'frame', old = $('#rPlan'), at = old && [old.scrollLeft, old.scrollTop], focus = document.activeElement?.closest('#rView [data-r]')?.dataset.r
  if (s.pic >= album(c).length) s.pic = 0
  $('#rTabs').innerHTML = tabsHTML(c); $('#rModes').innerHTML = modesHTML(c)
  stage.className = s.tab === 'album' ? 'aStage' : [s.tab === 'frame' ? 'aSnapshot' : '', s.tab === 'model' && s.room < 0 && s.check ? 'aTwin' : ''].filter(Boolean).join(' ')
  stage.innerHTML = stageHTML(c)
  const rooms = $('#rRooms'); rooms.className = s.tab === 'album' ? 'aThumbs' : ''; rooms.innerHTML = roomsHTML(c)
  $('#rHint').textContent = hintText(c); $('#rFacts').innerHTML = factsHTML(c); $('#rLooks').innerHTML = looksHTML(c); $('#rDesc').textContent = looks[s.style]
  const sheet = sheetOf(p, variant(c)); $('#rSource').innerHTML = `<a target="_blank" rel="noopener noreferrer" href="${esc(sheet.url)}">${sheet.pdf ? `PDF · ${t('aPage')} ${sheet.pdf}` : t('aOriginal')}${icon('go')}</a>`
  const strip = $('#rStrip'); strip.innerHTML = stripHTML(c); const on = $('[aria-pressed=true]', strip); if (on) strip.scrollLeft = Math.max(0, on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2)
  if (s.tab === 'plan' && at && s.zoom !== 1) { const q = $('#rPlan'); if (q) { q.scrollLeft = at[0]; q.scrollTop = at[1] } }
  for (const a of $$('#plans a')) a.toggleAttribute('aria-current', new URLSearchParams(a.hash.slice(1)).get('v') === String(s.idx + 1))
  // The buttons were drawn again: keep the keyboard where it was.
  if (focus && !document.activeElement?.closest('#rView')) ($(`[data-r="${CSS.escape(focus)}"]`, view) || $('#rTabs [aria-pressed=true]')).focus({ preventScroll: true })
  if (is3d) open3d(); else { turn++; seen = '' }
  if (o.save !== false) save()
}
let written = null
function save() {
  const q = [s.idx ? 'v=' + (s.idx + 1) : '', s.style !== p.style ? 's=' + (s.style + 1) : '', s.tab !== 'album' ? 't=' + tabId[s.tab] : ''].filter(Boolean).join('&')
  written = q ? '#' + q : ''; if (location.hash !== written) history.replaceState(history.state, '', location.pathname + location.search + written)
}
function restore() {
  const q = new URLSearchParams(location.hash.slice(1)), v = +q.get('v'), look = +q.get('s')
  if (v && !p.vs[v - 1]) return false
  s.idx = v ? v - 1 : 0; if (styles[look - 1]) s.style = look - 1
  Object.assign(s, { tab: tabs[q.get('t')] || 'album', pic: 0, room: -1, entry: false, check: false, tilt: false, split: false, zoom: 1 })
  if (s.tab === 'frame') s.room = frameRooms(variant(c))[0]
  return true
}

// ---- Actions ----------------------------------------------------------------------------------
const roomOfPicture = () => { const r = bank[shot(c)].r; return variant(c).r.findIndex(q => types[q[0]] === r) }
function toTab(tab) {
  if (s.tab !== tab) s.split = false
  if (tab === 'album' && s.room >= 0) { const r = types[variant(c).r[s.room][0]]; s.pic = Math.max(0, album(c).findIndex(k => bank[k].r === r)) }
  if (tab === 'frame') { if (s.tab === 'album') s.room = roomOfPicture(); if (s.room < 0) s.room = frameRooms(variant(c))[0] }
  if (tab === 'model' && s.tab !== 'frame') { s.room = -1; s.tilt = false; s.entry = false }
  if (tab === 'plan' || tab === 'album') s.entry = false
  if (tab !== 'model') s.check = false
  s.tab = tab; paint()
}
function pick(i) {
  if (!p.vs[i]) return
  if (p.vs[i].sh !== variant(c).sh) s.zoom = 1
  Object.assign(s, { idx: i, pic: 0, room: s.tab === 'frame' ? frameRooms(p.vs[i])[0] : -1 }); paint()
}
function look(i) {
  const type = s.room >= 0 && s.tab !== 'album' ? types[variant(c).r[s.room][0]] : bank[shot(c)].r
  s.style = i; s.pic = Math.max(0, album(c).findIndex(k => bank[k].r === type))
  if (s.tab === 'plan') s.tab = 'album'
  paint()
}
function step(n) {
  if (s.tab === 'album') s.pic = (s.pic + n + album(c).length) % album(c).length
  else { const a = frameRooms(variant(c)); s.room = a[(a.indexOf(s.room) + n + a.length) % a.length]; s.entry = false }
  paint()
}
function zoomPlan(k) {
  const q = $('#rPlan'), sheet = $('#rSheet'); if (!q) return
  const x = (q.scrollLeft + q.clientWidth / 2) / q.scrollWidth, y = (q.scrollTop + q.clientHeight / 2) / q.scrollHeight
  s.zoom = k ? Math.max(1, Math.min(6, s.zoom * k)) : 1; sheet.style.setProperty('--rz', s.zoom)
  q.scrollLeft = x * q.scrollWidth - q.clientWidth / 2; q.scrollTop = y * q.scrollHeight - q.clientHeight / 2
}
// Full screen: the rest of the page is switched off for the keyboard and for screen readers.
function large(on) {
  s.large = on; view.classList.toggle('rLarge', on); document.documentElement.classList.toggle('lock', on)
  for (let e = view; e !== document.body; e = e.parentElement) for (const q of e.parentElement.children) if (q !== e && !/SCRIPT|STYLE/.test(q.tagName)) q.inert = on
  $('#rTabs').innerHTML = tabsHTML(c); if (canvas) canvas.style.touchAction = on ? 'none' : 'pan-y'; model?.resize()
  if (on) { view.setAttribute('role', 'dialog'); view.setAttribute('aria-modal', 'true') } else { view.removeAttribute('role'); view.removeAttribute('aria-modal') }
  view.scrollTop = 0; $('#rTabs .orb').focus({ preventScroll: true })
}
view.addEventListener('click', e => {
  const b = e.target.closest('[data-r]'); if (!b) return
  const [act, v] = b.dataset.r.split(':'), n = +v
  switch (act) {
    case 'tab': toTab(v); break
    case 'pic': s.pic = n; paint(); break
    case 'prev': case 'next': step(act === 'next' ? 1 : -1); break
    case 'style': look(n); break
    case 'split': s.split = !s.split; s.at = 50; paint(); (s.split ? $('.dRange') : $('[data-r=split]'))?.focus({ preventScroll: true }); break
    case 'swap': s.pair = 3 - s.style - partner(s); paint(); break
    case 'match': s.room = roomOfPicture(); s.entry = false; s.split = false; s.tab = 'model'; paint(); break
    case 'room': s.entry = s.check = s.tilt = false; s.room = n; seen = ''; paint(); break
    case 'top': case 'orbit': s.tilt = act === 'orbit'; s.entry = false; s.room = -1; seen = ''; paint(); break
    case 'check': s.check = !s.check; s.entry = s.tilt = false; s.room = -1; paint(); break
    case 'doors': s.doors = !s.doors; paint(); break
    case 'entrance': ready().then(ok => { s.tab = 'model'; s.check = s.tilt = false; s.entry = !!ok; s.room = ok ? engine.findEntrance(scaled(p, variant(c))).index : -1; seen = ''; paint() }); break
    case 'light': s.day = !s.day; paint(); break
    case 'pin': pick(n); break
    case 'unit': pick((s.idx + n + p.vs.length) % p.vs.length); break
    case 'pins': s.pins = !s.pins; paint(); break
    case 'large': large(!s.large); break
    case 'in': case 'out': case 'reset': { const k = { in: 1.3, out: 1 / 1.3, reset: 0 }[act]; if (s.tab === 'plan') zoomPlan(k); else if (k) model?.zoom(k); else { s.tilt ? model?.orbit() : model?.reset() } break }
  }
})
view.addEventListener('change', e => { if (e.target.id === 'rQuick') look(+e.target.value) })
view.addEventListener('input', e => { if (e.target.classList.contains('dRange')) { s.at = +e.target.value; e.target.parentElement.style.setProperty('--slice', s.at + '%') } })
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && s.large) { e.preventDefault(); return large(false) }
  if (/^Arrow(Left|Right)$/.test(e.key) && e.target.closest?.('#rView') && !e.target.closest('input,select,canvas,#rPlan') && (s.tab === 'album' && !s.split || s.tab === 'frame')) { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1) }
})
let x0 = null
view.addEventListener('touchstart', e => { x0 = e.touches.length === 1 && (e.target.classList.contains('rScene') || s.tab === 'frame' && e.target.tagName === 'CANVAS') ? e.touches[0].clientX : null }, { passive: true })
view.addEventListener('touchend', e => { if (x0 !== null && !s.split) { const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 60) step(d < 0 ? 1 : -1) } x0 = null }, { passive: true })
// A plan chosen in the list below opens in the viewer above.
window.addEventListener('hashchange', () => { if (location.hash === written || !/^#?([vst]=|$)/.test(location.hash)) return; if (restore()) { seen = ''; paint({ save: false }); written = location.hash; if (scrollY > view.offsetTop + 80) view.scrollIntoView({ block: 'start' }) } })
document.addEventListener('click', e => { const a = e.target.closest('#plans a'); if (a && a.hash === location.hash) view.scrollIntoView({ block: 'start' }) })
window.addEventListener('pagehide', e => { if (!e.persisted) close() })

// ---- Materials on the developer's own site ------------------------------------------------------
const list = $('#rOffList')
$('#rWebSearch')?.addEventListener('input', e => { const q = e.target.value.trim().replace(',', '.').toLowerCase(); let n = 0; for (const li of list.children) { li.hidden = !!q && !li.textContent.toLowerCase().replace(',', '.').includes(q); n += !li.hidden } list.dataset.none = n ? '' : t('aNone') })
list?.addEventListener('click', e => {
  const a = e.target.closest('a[data-pic]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return
  e.preventDefault(); const box = $('#rRemote')
  box.hidden = false; box.innerHTML = `<div class="rOnlineTitle"><b>${esc(a.textContent)}</b><button class="orb" type="button" data-hide aria-label="${t('close')}">${icon('close')}</button></div><img referrerpolicy="no-referrer" src="${esc(a.href)}" alt="${esc(a.textContent)}"><p class="notes" hidden>${t('aWebFail')}</p><a class="lineBtn" target="_blank" rel="noopener noreferrer" href="${esc(a.href)}">${t('aWebOpen')}${icon('go')}</a>`
  $('img', box).addEventListener('error', x => { x.target.hidden = true; $('p', box).hidden = false }); box.scrollIntoView({ block: 'nearest' })
  $('[data-hide]', box).addEventListener('click', () => { box.hidden = true; box.replaceChildren(); a.focus() })
})

// The page arrives with the first state already drawn, so nothing is repainted without a reason.
if (location.hash && /[vst]=/.test(location.hash) && restore()) paint({ save: false })
else for (const a of $$('#plans a')) a.toggleAttribute('aria-current', a.hash.startsWith('#v=1') && !/^#v=1\d/.test(a.hash))
written = location.hash
