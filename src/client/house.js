// House page: picture, 3D model, interior, sketches and structure in one place.
import './site.js'
import { $, $$, base, json, setAttachment, t, wireForms, money } from './common.js'
import { createStage } from './stage.js'
import { houseById, stoneHex, roofHexes } from '../data/houses.js'

const { id, slug } = json('house'), house = houseById(id), name = $('h1').firstChild.textContent
const s = { mode: 'photo', level: 0, room: null, pack: 'ready', stone: house.stone, roof: 'graphite', furniture: true, sheet: 'plan', split: false }
const studio = $('#studio'), still = $('#still'), planStage = $('#planStage'), splitBtn = $('#splitBtn'), range = $('#splitRange'), stageBox = $('#stage')
const stage = createStage({ label: `3D: ${name}`, onFail() { for (const b of $$('button', $('#mode'))) if (['3d', 'interior', 'structure'].includes(b.dataset.mode)) b.disabled = true; go('photo') }, onTouch() { if (s.split) split(false) } })

const params = () => {
  const inside = s.mode === 'interior'
  return { house, mode: s.mode === 'structure' ? 'frame' : !inside ? 'outside' : s.room == null ? 'inside' : 'room', level: s.level, room: s.room ?? undefined, furniture: s.furniture && s.pack === 'ready', pack: s.pack, photo: `${base}assets/houses/${slug}.webp`, stoneColor: s.stone === house.stone ? undefined : stoneHex[s.stone], roofColor: s.roof === 'graphite' ? undefined : roofHexes[s.roof] }
}
async function draw() {
  if (!['3d', 'interior', 'structure'].includes(s.mode)) return stage.hide()
  const p = params(), e = await stage.engine().catch(() => null); if (!e) return stage.render(p)
  p.layout = e.scheme(p.house, s.level); if (!(await stage.render(p))) return
  if (s.mode === '3d') { still.hidden = !s.split; splitBtn.hidden = s.stone !== house.stone || s.roof !== 'graphite' } else still.hidden = true
}
function planView() {
  const src = s.sheet === 'plan' ? $(`#plans [data-floor="${s.level}"] svg`) : s.sheet === 'court' ? $$('#plans svg').at(-1) : $(`#plans img[src*="-${s.sheet}."]`)
  const e = src.cloneNode(true); e.removeAttribute('loading'); planStage.replaceChildren(e)
}
function go(mode, keep) {
  s.mode = mode; if (mode !== '3d') split(false)
  studio.dataset.mode = mode
  for (const b of $$('button', $('#mode'))) b.setAttribute('aria-pressed', b.dataset.mode === mode)
  for (const e of $$('[data-when]')) e.hidden = !e.dataset.when.split(' ').includes(mode)
  still.hidden = !(mode === 'photo' || mode === '3d' && !stage.viewer); planStage.hidden = mode !== 'plan'; splitBtn.hidden = true
  if (mode === 'plan') planView()
  if (mode === 'interior' && !keep) s.room = null
  sync(); draw()
  if (mode !== 'photo') history.replaceState(null, '', '#' + mode); else if (location.hash) history.replaceState(null, '', location.pathname + location.search)
}
const floors = $('#floors')
function sync() {
  // The storey buttons belong to the floor plan and the interior.
  floors.hidden = !floors.childElementCount || !(s.mode === 'interior' || s.mode === 'plan' && s.sheet === 'plan'); stageBox.toggleAttribute('data-floors', !floors.hidden)
  const storey = $(`[data-level="${s.level}"]`, floors); if (storey) $('#floorName').textContent = storey.textContent
  for (const b of $$('[data-level]')) if (!b.dataset.room) b.setAttribute('aria-pressed', +b.dataset.level === s.level)
  for (const e of $$('[data-levelrooms]')) e.hidden = +e.dataset.levelrooms !== s.level
  for (const b of $$('.roomRow')) b.setAttribute('aria-pressed', s.mode === 'interior' && +b.dataset.level === s.level && +b.dataset.room === s.room)
  for (const b of $$('[data-sheet]')) b.setAttribute('aria-pressed', b.dataset.sheet === s.sheet)
  for (const b of $$('[data-pack]')) b.setAttribute('aria-pressed', (b.dataset.pack === 'shell') === (s.pack === 'shell'))
  for (const b of $$('[data-stone]')) b.setAttribute('aria-pressed', b.dataset.stone === s.stone)
  for (const b of $$('[data-roof]')) b.setAttribute('aria-pressed', b.dataset.roof === s.roof)
  $('#wholeFloor').hidden = s.room == null; $('#roomNote').textContent = t(s.pack === 'shell' ? 'shellRooms' : 'furnitureNote'); $('#furniture').disabled = s.pack === 'shell'
  // The designer starts from what is chosen here.
  const link = $('#customise'), q = new URLSearchParams({ project: slug }); if (s.pack === 'shell') q.set('service', 'shell'); if (s.stone !== house.stone) q.set('stone', s.stone); if (s.roof !== 'graphite') q.set('roof', s.roof); link.search = q
  const a = $('[data-stone][aria-pressed=true]'), b = $('[data-roof][aria-pressed=true]'); if (a) $('[data-stonename]').textContent = a.title; if (b) $('[data-roofname]').textContent = b.title
}
const mobileUp = () => { if (matchMedia('(max-width:760px)').matches && stageBox.getBoundingClientRect().top < 0) studio.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
studio.addEventListener('click', e => {
  const b = e.target.closest('button'), g = !b && e.target.closest('#planStage [data-room]'); if (!b && !g) return
  if (g) { s.room = +g.dataset.room; return go('interior', true) }
  const d = b.dataset
  if (d.mode) { if (d.mode === 'interior' && s.mode === 'plan') s.room = null; go(d.mode) }
  else if (d.room) { s.level = +d.level; s.room = +d.room; go('interior', true); mobileUp() }
  else if (d.level) { s.level = +d.level; s.room = null; sync(); s.mode === 'plan' ? (s.sheet = 'plan', sync(), planView()) : draw() }
  else if (d.sheet) { s.sheet = d.sheet; sync(); planView() }
  else if (d.pack) { s.pack = d.pack === 'shell' ? 'shell' : 'ready'; sync(); if (s.mode === 'interior') draw() }
  else if (d.stone) { s.stone = d.stone; split(false); sync(); s.mode === '3d' ? draw() : go('3d') }
  else if (d.roof) { s.roof = d.roof; split(false); sync(); s.mode === '3d' ? draw() : go('3d') }
  else if (b.id === 'wholeFloor') { s.room = null; sync(); draw() }
  else if (b === splitBtn) split(!s.split)
})
$('#furniture').addEventListener('change', e => { s.furniture = e.target.checked; draw() })

// Picture against model: the first camera position repeats the cover picture.
function split(on) {
  if (s.split === on) return
  s.split = on; stageBox.dataset.split = on; range.hidden = !on; splitBtn.setAttribute('aria-pressed', on)
  if (on) { stage.viewer?.spin(false); stage.viewer?.home(); if (stage.evening) stage.setEvening(false); still.hidden = false; place(50) } else if (s.mode === '3d' && stage.viewer) still.hidden = true
}
const place = v => { v = Math.max(3, Math.min(97, v)); stageBox.style.setProperty('--split', v + '%'); range.setAttribute('aria-valuenow', Math.round(v)) }
range.addEventListener('pointerdown', e => { range.setPointerCapture(e.pointerId); const mv = q => { const r = stageBox.getBoundingClientRect(); place((q.clientX - r.left) / r.width * 100) }; range.addEventListener('pointermove', mv); range.addEventListener('lostpointercapture', () => range.removeEventListener('pointermove', mv), { once: true }) })
range.addEventListener('keydown', e => { const k = { ArrowLeft: -4, ArrowRight: 4 }[e.key]; if (k) { e.preventDefault(); place(+range.getAttribute('aria-valuenow') + k) } })

$('#customise').addEventListener('click', () => { try { sessionStorage.removeItem('amur:link') } catch { /* private mode */ } })
setAttachment(() => { const P = $$('[data-pack] b').map(b => money(+b.dataset.amd)); return { title: name, text: `Проект: ${house.name.ru} (№ ${house.no})\nКомплектация: ${s.pack === 'shell' ? 'черновой' : 'под ключ'}\nПримерные цены: под ключ ${P[0]}, черновой ${P[1]}\nКамень: ${s.stone}` } })
wireForms()
const first = location.hash.slice(1); if (['3d', 'interior', 'plan', 'structure'].includes(first)) go(first); else sync()
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (['3d', 'interior', 'plan', 'structure'].includes(h) && h !== s.mode) go(h) })
