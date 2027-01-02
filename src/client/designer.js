// 3D home designer: every setting changes the model, the sketch, the room list and the price.
import { $, $$, base, designTitle, esc, icon, lang, money, plural, read, setAttachment, store, t, toast, wireForms } from './common.js'
import './site.js'
import { createStage } from './stage.js'
import { areaPending, houses } from '../data/houses.js'
import { defaults, fields, steps } from '../data/options.js'
import prices from '../data/prices.json'
import { estimate, mortgage, visibleFields } from '../lib/calc.js'
import { areaRange, change, fromHouse, hasBasement, houseArea, levelsOf, migrate, nextArea, plotConflict, roofColor, roomLimits, sanitize, toHouse } from '../lib/state.js'
import { elevation, floorSVG, levelName, roomTitle, scheme } from '../lib/plans.js'
import { num, pick } from '../lib/i18n.js'
import { site } from '../data/site.js'

const L = v => pick(v, lang), slugOf = h => h.name.en.toLowerCase().replace(/[^a-z]+/g, '-')
const ui = { mode: '3d', level: 0, room: null, sheet: 'plan', furniture: true, currency: read('currency', 'AMD'), openStep: null, mort: read('mortgage', { down: prices.mortgage?.down ?? 30, years: prices.mortgage?.term ?? 15, rate: prices.mortgage?.rate ?? 12 }) }
const studio = $('#studio'), panel = $('#panel'), planStage = $('#planStage'), stageBox = $('#stage'), past = []
const amd = v => money(v, ui.currency, prices.usdRate)

// Start: chosen house from the address, the saved draft, a design from the previous site, defaults.
// The address keeps the chosen house, so a reload, a shared link and another language open the same one.
// Once the visitor has edited it in this tab, the saved draft is opened instead.
const tab = { get link() { try { return sessionStorage.getItem('amur:link') } catch { return null } }, set link(v) { try { v ? sessionStorage.setItem('amur:link', v) : sessionStorage.removeItem('amur:link') } catch { /* private mode */ } } }
const linked = () => { const q = new URLSearchParams(location.search), id = q.get('project'), h = id && houses.find(x => x.id === id || slugOf(x) === id); return h && { h, pick: { service: q.get('service'), stone: q.get('stone'), roof: q.get('roof') } } }
function initial() {
  const go = linked(); if (go && !(tab.link === location.search && read('design'))) return fromHouse(go.h, go.pick)
  const d = read('design'); if (d) return sanitize(d)
  try { const old = JSON.parse(localStorage.getItem('sah.cfg.v1')); const s = old && migrate(old); if (s) return s } catch { /* unreadable old save */ }
  return sanitize({ ...defaults, base: 'custom' })
}
let s = initial()
// Saves the draft together with the text for the request form on the other pages.
let textTimer
function keep() {
  store('design', s); const go = linked()
  if (go && s.base !== go.h.id) { history.replaceState(null, '', location.pathname + location.hash); tab.link = null } else if (go) tab.link = location.search
  clearTimeout(textTimer); textTimer = setTimeout(() => store('designText', asText()), 300)
}
const stage = createStage({ label: t('myHouse'), onFail() { for (const b of $$('button', $('#mode'))) if (b.dataset.mode !== 'plan') b.disabled = true; if (ui.mode !== 'plan') go('plan') } })

// ---- Controls -------------------------------------------------------------------------------
const unit = f => f.unit ? ' ' + t(f.unit) : ''
const swatchStyle = o => o.color.includes('gradient') ? `background:${o.color}` : `--c:${o.color}`
const stoneIds = ['tuff', 'tuffBlack', 'tuffYellow', 'tuffGrey', 'basalt', 'travertine', 'brick']
function control(f) {
  const v = s[f.id], label = f.label ? L(f.label) : ''
  const head = (extra = '') => label ? `<div class="flex"><h4 id="l-${f.id}">${label}</h4>${extra}</div>` : ''
  const press = o => f.type === 'multi' ? v.includes(o.id) : v === o.id
  if (f.type === 'cards') return `${head()}<div class="optCards" role="group"${label ? ` aria-labelledby="l-${f.id}"` : ''}>${f.options.map(o => `<button type="button" data-set="${f.id}" data-value="${o.id}" aria-pressed="${press(o)}">${icon(o.icon || 'check')}<span><b>${L(o.label)}</b>${o.desc ? `<small>${L(o.desc)}</small>` : ''}</span></button>`).join('')}</div>`
  if (f.type === 'choice' || f.type === 'multi') return `${head()}<div class="segment wrapSeg" role="group"${label ? ` aria-labelledby="l-${f.id}"` : ''}>${f.options.map(o => `<button type="button" data-set="${f.id}" data-value="${o.id}" aria-pressed="${press(o)}">${L(o.label)}</button>`).join('')}</div>`
  if (f.type === 'swatches') return `${head(`<span data-of="${f.id}">${L(f.options.find(o => o.id === v)?.label)}</span>`)}<div class="swatches" role="group">${f.options.map(o => `<button type="button" class="swatch${stoneIds.includes(o.id) ? ' stone' : ''}" style="${swatchStyle(o)}" data-set="${f.id}" data-value="${o.id}" aria-pressed="${press(o)}" aria-label="${L(o.label)}" title="${L(o.label)}"></button>`).join('')}</div>`
  if (f.type === 'range') return `<label class="ctrl"><span>${label}</span><input type="range" data-range="${f.id}" min="${f.id === 'area' ? areaRange(s)[0] : f.min}" max="${f.id === 'area' ? areaRange(s)[1] : f.max}" step="${f.step}" value="${v}"><b data-of="${f.id}">${num(v, lang)}${unit(f)}</b></label>`
  if (f.type === 'number') return `<label class="ctrl numCtrl"><span>${label}</span><i><input type="number" inputmode="numeric" data-number="${f.id}" min="${f.min}" max="${f.max}" step="${f.step}" value="${v}">${unit(f)}</i></label>`
  if (f.type === 'stepper') return `<div class="ctrl"><span>${label}</span><i class="stepper"><button type="button" class="orb" data-step="${f.id}" data-by="-1" aria-label="${label} −1">${icon('minus')}</button><b data-of="${f.id}">${v}</b><button type="button" class="orb" data-step="${f.id}" data-by="1" aria-label="${label} +1">${icon('plus')}</button></i></div>`
  // toggle and check
  const sub = f.sub && v ? `<div class="sub">${f.sub.filter(q => !q.showIf || q.showIf(s)).map(control).join('')}</div>` : ''
  return `<label class="check${f.type === 'toggle' ? ' tog' : ''}"><input type="checkbox" data-check="${f.id}"${v ? ' checked' : ''}><span>${label}${f.desc ? `<small>${L(f.desc)}</small>` : ''}</span></label>${sub}`
}
const shownSteps = () => steps.filter(q => !q.showIf || q.showIf(s))
const plotNote = () => { const c = plotConflict(s); return c ? t('plotSmall').replace('{a}', num(c.house, lang)).replace('{b}', num(c.plot, lang)) : '' }
const lockNote = id => id === 'land' ? '<p class="notes warn" data-plotnote hidden></p>' : id === 'roof' && s.floors === 'mansard' ? `<p class="notes">${t('loftRoof')}</p>` : id === 'house' ? '<p class="notes" data-limits></p>' : ''
const stepBody = q => `${q.hint ? `<p class="notes">${L(q.hint)}</p>` : ''}${q.fields.filter(f => !f.showIf || f.showIf(s)).map(f => `<div class="optField" data-field="${f.id}">${control(f)}</div>`).join('')}${lockNote(q.id)}`
function drawPanel() {
  const open = new Set($$('details[data-step][open]', panel).map(d => d.dataset.step)); if (!panel.dataset.ready) { open.add('service'); open.add('house') }
  $('#jump').innerHTML = shownSteps().map(q => `<button type="button" data-jump="${q.id}">${L(q.short)}</button>`).join('')
  const from = houses.find(h => h.id === s.base)
  panel.innerHTML = `<section class="startFrom"><label class="pick"><span>${from ? t('basedOn').replace('{n}', esc(L(from.name))) : t('startFrom')}</span>${icon('down')}<select id="startFrom" aria-label="${t('startFrom')}"><option value="custom">${t('blank')}</option>${houses.map(h => `<option value="${h.id}"${h.id === s.base ? ' selected' : ''}>${esc(L(h.name))} · ${areaPending.has(h.id) ? t(h.form) : `${h.area} ${t('m2')}`}</option>`).join('')}</select></label><p class="notes" data-sourcearea hidden></p></section>
${shownSteps().map((q, i) => `<details class="paramGroup" data-step="${q.id}"${open.has(q.id) ? ' open' : ''}><summary><small>${String(i + 1).padStart(2, '0')}</small><span>${L(q.short)}</span>${icon('plus')}</summary><div class="stepBody">${stepBody(q)}</div></details>`).join('')}
<section class="section" id="viewList"></section>
<details class="paramGroup" data-step="mortgage"${open.has('mortgage') ? ' open' : ''}><summary><small>${icon('home')}</small><span>${t('mortgage')}</span>${icon('plus')}</summary><div class="stepBody" id="mortgage"></div></details>
<details class="paramGroup" data-step="summary"${open.has('summary') ? ' open' : ''}><summary><small>${icon('check')}</small><span>${t('summary')}</span>${icon('plus')}</summary><div class="stepBody" id="summary"></div></details>
<a class="pill dark orderCall" href="tel:${site.tel}">${icon('phone')}<span>${t('callOrder')}</span></a><button class="pill outline wide" type="button" data-open="callback">${icon('send')}${t('sendDesign')}</button><p class="notes">${t('estNote')}</p>`
  panel.dataset.ready = 1
}
// ui: single double attic m m2 plan frontView side gHouse gSystems gInterior gPlot gGarden gTech base landPrep poolIndoor
const groups = { house: 'gHouse', systems: 'gSystems', interior: 'gInterior', plot: 'gPlot', garden: 'gGarden', tech: 'gTech' }
function lineName(key) {
  const [a, b] = key.split(':')
  if (key === 'base') return t('base'); if (key === 'land:prep') return t('landPrep'); if (key === 'poolIndoor') return t('poolIndoor')
  if (a === 'land') return `${L(fields.get(b).label)}: ${L(fields.get(b).options.find(o => o.id === s[b]).label).toLowerCase()}`
  const f = fields.get(a); if (!f) return key
  if (b) return L(f.options.find(o => o.id === b).label)
  const o = f.options?.find(q => q.id === s[a]); return `${L(f.label || steps.find(q => q.id === f.step).title)}${o ? ': ' + L(o.label).toLowerCase() : ''}`
}
let shown = 0, tween
function count(e, to) {
  cancelAnimationFrame(tween); const from = shown || to, t0 = performance.now(); shown = to
  if (from === to || matchMedia('(prefers-reduced-motion:reduce)').matches) { e.textContent = amd(to); return }
  const run = now => { const k = Math.min(1, (now - t0) / 450), q = 1 - (1 - k) ** 3; e.textContent = amd(k < 1 ? Math.round((from + (to - from) * q) / 1000) * 1000 : to); if (k < 1) tween = requestAnimationFrame(run) }
  tween = requestAnimationFrame(run)
}
function drawPrice() {
  const e = estimate(s, prices), both = s.service === 'renovation' ? null : { turnkey: estimate(s, prices, 'turnkey').total, shell: estimate(s, prices, 'shell').total }
  const bar = $('#priceBar'), open = $('details', bar)?.open
  bar.innerHTML = `<div class="priceMain"><span><small>${t('estimate')} · ${t('demoPrice').toLowerCase()}</small><b id="total"></b></span><span class="meta">${s.service === 'renovation' ? s.area : houseArea(s)} ${t('m2')}<button type="button" id="currency">${ui.currency === 'AMD' ? 'USD' : 'AMD'}</button></span></div>
${both ? `<div class="packList two">${['turnkey', 'shell'].map(p => `<button type="button" class="offer" data-set="service" data-value="${p}" aria-pressed="${s.service === p}"><span>${t(p)}</span><b>${amd(both[p])}</b><i>${icon('check')}</i></button>`).join('')}</div>` : ''}
<p class="notes warn" data-plotnote role="status" hidden></p><details${open ? ' open' : ''}><summary><span>${t('breakdown')}</span>${icon('plus')}</summary><table class="breakdown">${Object.entries(groups).map(([g, n]) => { const l = e.lines.filter(q => q.group === g); return l.length ? `<tbody><tr><th scope="rowgroup">${t(n)}</th><td>${amd(l.reduce((a, q) => a + q.amount, 0))}</td></tr>${l.map(q => `<tr><td>${lineName(q.key)}</td><td>${amd(q.amount)}</td></tr>`).join('')}</tbody>` : '' }).join('')}<tbody><tr class="sum"><th>${t('total')}</th><td>${amd(e.total)}</td></tr></tbody></table></details>`
  count($('#total'), e.total); return e
}
function drawMortgage(total) {
  const m = ui.mort, box = $('#mortgage'), q = mortgage(total, m.down, m.years, m.rate)
  if (!box.firstChild) box.innerHTML = [['down', t('down'), 0, 90, 5, '%'], ['years', t('term'), 1, 30, 1, ''], ['rate', t('rate'), 0, 30, .5, '%']].map(([k, n, a, b, st, u]) => `<label class="ctrl"><span>${n}</span><input type="range" data-mort="${k}" min="${a}" max="${b}" step="${st}" value="${m[k]}"><b data-u="${u}"></b></label>`).join('') + `<dl class="mortOut"></dl><p class="notes">${t('mortgageNote')}</p>`
  for (const i of $$('[data-mort]', box)) { const b = i.nextElementSibling; b.textContent = num(m[i.dataset.mort], lang) + (i.dataset.mort === 'years' ? ' ' + plural(m.years, lang, t('years')) : b.dataset.u); i.setAttribute('aria-valuetext', b.textContent) }
  $('.mortOut', box).innerHTML = [[t('monthly'), q.monthly], [t('down'), q.down], [t('loan'), q.loan], [t('over'), q.over]].map(([n, v]) => `<div><dt>${n}</dt><dd>${amd(Math.round(v / 1000) * 1000)}</dd></div>`).join('')
}
// All visible choices as text: for the summary and for the request.
function choices(as) {
  const v = visibleFields(s), out = [], say = o => pick(o, as || lang)
  for (const q of shownSteps()) for (const f0 of q.fields) for (const f of [f0, ...(s[f0.id] && f0.sub || [])]) {
    if (!v.has(f0.id) || f.showIf && !f.showIf(s)) continue
    const x = s[f.id], n = say(f.label || (f0 !== f ? f0.label : q.title))
    if (typeof x === 'boolean') { if (x) out.push([q, n, '✓']) } else if (Array.isArray(x)) out.push([q, n, x.map(i => say(f.options.find(o => o.id === i).label)).join(', ') || '−'])
    else if (f.options) out.push([q, n, say(f.options.find(o => o.id === x)?.label)]); else out.push([q, n, num(x, as || lang) + (f.unit ? ' ' + (as ? { m: 'м', m2: 'м²' }[f.unit] : t(f.unit)) : '')])
  }
  return out
}
function drawSummary() {
  const box = $('#summary'); if (!box.closest('details').open) return
  const by = new Map(); for (const [q, n, x] of choices()) by.set(q, [...(by.get(q) || []), [n, x]])
  box.innerHTML = [...by].map(([q, l]) => `<div class="sumBlock"><div class="flex"><h4>${L(q.short)}</h4><button type="button" class="clearBtn" data-jump="${q.id}">${t('edit')}</button></div><dl>${l.map(([n, x]) => `<div><dt>${n}</dt><dd>${x === '✓' ? t('yes') : x}</dd></div>`).join('')}</dl></div>`).join('')
}

// ---- Views ----------------------------------------------------------------------------------
const reno = () => s.service === 'renovation'
function params() {
  const h = toHouse(s), inside = ui.mode === 'interior', ls = levelsOf(s); if (!ls.includes(ui.level)) { ui.level = 0; ui.room = null }
  return { house: h, layout: scheme(h, ui.level), mode: ui.mode === 'structure' ? 'frame' : !inside ? 'outside' : ui.room == null ? 'inside' : 'room', level: ui.level, room: ui.room ?? undefined, furniture: ui.furniture && s.service !== 'shell', pack: s.service === 'shell' ? 'shell' : 'ready', plot: ui.mode === '3d' ? s : null, pool: s.pool ? { size: s.poolSize.split('x').map(Number), shape: s.poolShape } : null, dry: s.landscape && s.landscapeStyle === 'mediterranean', roofColor: roofColor(s) || undefined }
}
let job, busy = false, focusOn = null
function draw(delay = 0) {
  clearTimeout(job); if (ui.mode === 'plan') return planView()
  job = setTimeout(async () => { if (busy) return draw(120); busy = true; try { if (await stage.render(params()) && focusOn) { stage.viewer?.focus(focusOn); focusOn = null } } finally { busy = false } }, delay)
}
function planView() {
  const h = toHouse(s); stage.hide(); planStage.hidden = false
  if (ui.sheet === 'plan') { planStage.innerHTML = floorSVG(h, ui.level, lang, { active: ui.room }); return }
  const e = elevation(h, ui.sheet === 'side'), c = document.createElement('canvas'); c.width = e.width; c.height = e.height; c.setAttribute('role', 'img'); c.setAttribute('aria-label', t(ui.sheet === 'side' ? 'side' : 'frontView')); c.getContext('2d').putImageData(new ImageData(e.data, e.width, e.height), 0, 0); planStage.replaceChildren(c)
}
function drawViewList() {
  const box = $('#viewList'), h = toHouse(s), ls = levelsOf(s); if (!ls.includes(ui.level)) ui.level = 0
  const q = scheme(h, ui.level), legend = ui.mode === 'structure', floors = $('#floors')
  floors.hidden = ls.length < 2 || !(ui.mode === 'interior' || ui.mode === 'plan' && ui.sheet === 'plan'); stageBox.toggleAttribute('data-floors', !floors.hidden)
  const names = ls.map(n => `<button type="button" data-level="${n}">${levelName(h, n, lang)}</button>`).join(''); if (floors.names !== names) floors.innerHTML = floors.names = names
  for (const b of floors.children) b.setAttribute('aria-pressed', +b.dataset.level === ui.level)
  box.innerHTML = legend ? `<h3>${t('structure')}</h3><ul class="legend"><li style="--c:#d9d2bd">${t('columns')}</li><li style="--c:#d8883c">${t('belts')}</li><li style="--c:#77776f">${t('foundation')}</li><li style="--c:#7ba3a8">${t('slabs')}</li></ul><p class="notes">${t('structureNote')}</p>`
    : `<div class="flex"><h3>${t('rooms')}${ls.length > 1 ? `: ${levelName(h, ui.level, lang)}` : ''}</h3><span>${num(q.A, lang)} ${t('m2')}</span></div>${ui.mode === 'plan' ? `<div class="segment">${[['plan', 'plan'], ['front', 'frontView'], ['side', 'side']].map(([k, n]) => `<button type="button" data-sheet="${k}" aria-pressed="${ui.sheet === k}">${t(n)}</button>`).join('')}</div>` : ''}${ui.mode === 'interior' ? `${ui.room == null ? '' : `<button class="pill outline wide" type="button" id="wholeFloor">${icon('layers')}${t('wholeFloor')}</button>`}<label class="check"><input type="checkbox" id="furniture"${ui.furniture ? ' checked' : ''}${s.service === 'shell' ? ' disabled' : ''}><span>${t('furniture')}</span></label><p class="notes">${t(s.service === 'shell' ? 'shellRooms' : 'furnitureNote')}</p>` : ''}<p class="labelIntro">${t('enterRoom')}</p>${q.rooms.map(r => `<button class="roomRow" type="button" data-room="${r.index}" aria-pressed="${ui.mode === 'interior' && ui.room === r.index}"><i>${String(r.index + 1).padStart(2, '0')}</i><span>${roomTitle(r, lang)}</span><b>${num(r.area, lang)} ${t('m2')}</b>${icon('go')}</button>`).join('')}`
}
function go(mode) {
  ui.mode = mode; studio.dataset.mode = mode; planStage.hidden = mode !== 'plan'
  for (const b of $$('button', $('#mode'))) b.setAttribute('aria-pressed', b.dataset.mode === mode)
  drawViewList(); draw()
}
// Refreshes everything after a change of the state.
function refresh(full = true) {
  if (full) { drawPanel() } else for (const e of $$('[data-of]', panel)) { const f = fields.get(e.dataset.of), v = s[f.id]; e.textContent = f.options ? L(f.options.find(o => o.id === v)?.label) : num(v, lang) + unit(f) }
  const m = reno() ? null : roomLimits(s), lim = $('[data-limits]', panel); if (lim) lim.textContent = m ? `${t('roomsLimit')}: ${t('beds').toLowerCase()} ${m.beds}, ${t('baths').toLowerCase()} ${m.baths}` : ''
  const src = $('[data-sourcearea]', panel), from = !reno() && houses.find(h => h.id === s.base), now = reno() ? 0 : houseArea(s)
  src.textContent = !from ? '' : areaPending.has(from.id) ? t('areaOpen') : from.area !== now ? t('areaDiffers').replace('{a}', from.area).replace('{b}', now) : ''; src.hidden = !src.textContent
  const e = drawPrice(); for (const x of $$('[data-plotnote]')) { x.textContent = plotNote(); x.hidden = !x.textContent }
  drawViewList(); drawMortgage(e.total); drawSummary(); $('#undo').disabled = !past.length
}
const spotOf = { garage: 'garage', pool: 'pool', poolPlace: 'pool', poolShape: 'pool', poolSize: 'pool', kitchen: 'kitchen', kitchenType: 'kitchen', gazebo: 'gazebo', sauna: 'sauna', kids: 'kids', kidsPlayset: 'kids', kidsSandbox: 'kids', kidsTrampoline: 'kids', kidsHouse: 'kids', water: 'water', fountain: 'water', pond: 'water', waterfall: 'water', fence: 'fence', fenceType: 'fence', solar: 'solar', terrain: 'terrain', ac: 'ac', cctv: 'cctv', ev: 'ev' }
const insideFields = new Set(['floorMat', 'wallFinish', 'kitchenStyle', 'stairs', 'stairsMat', 'bathStyle', 'finish']), roomFor = { kitchenStyle: 'k', bathStyle: 'h', stairs: 's', stairsMat: 's', floorMat: 'l', wallFinish: 'l', finish: 'l' }
function set(key, value, live) {
  if (JSON.stringify(s[key]) === JSON.stringify(value) && key !== 'quality') return
  if (!live || !set.live) { past.push(structuredClone(s)); if (past.length > 40) past.shift() }
  set.live = live
  const also = change(s, key, value).filter(k => !['facadeTouched', 'area', 'width', 'depth', 'quality'].includes(k) && fields.has(k))
  if (key === 'service' && value !== 'renovation' && !s.width) s = sanitize(s)
  keep()
  // Show the part of the house this setting belongs to.
  if (insideFields.has(key) && ui.mode !== 'plan' && s.service !== 'shell') {
    const code = roomFor[key], at = levelsOf(s).filter(n => n >= 0).map(n => [n, scheme(toHouse(s), n).rooms.find(r => r.code === code)]).find(q => q[1])
    if (at && ui.mode !== 'interior') { ui.level = at[0]; ui.room = at[1].index; refresh(!live); return go('interior') }
    if (at && (key !== 'floorMat' && key !== 'wallFinish' && key !== 'finish')) { ui.level = at[0]; ui.room = at[1].index }
  } else if (spotOf[key] && s[key] !== false && s[key] !== 'none') { if (!(key.startsWith('pool') && s.poolPlace === 'indoor')) { focusOn = spotOf[key]; if (ui.mode !== '3d') { refresh(!live); return go('3d') } } else { ui.level = -1; ui.room = scheme(toHouse(s), -1).rooms.find(r => r.code === 'p')?.index ?? null; refresh(!live); return go('interior') } } else if (['facade', 'trim', 'roofColor', 'roofMaterial', 'roofShape', 'slats', 'chimney', 'terrace', 'walls', 'landscape', 'landscapeStyle', 'lighting'].includes(key) && ui.mode === 'interior') { refresh(!live); return go('3d') }
  if (key === 'lighting' && value) stage.setEvening(true)
  if (key === 'cellar' && value && ui.mode === 'interior') ui.level = -1
  refresh(!live); draw(live ? 140 : 0)
  if (also.length && !live && !['quality', 'service'].includes(key)) toast(`${t('adjusted')} ${also.map(k => L(fields.get(k).label || steps.find(q => q.id === fields.get(k).step).title).toLowerCase()).join(', ')}`)
}
function replace(next, note) { past.push(structuredClone(s)); s = next; ui.level = 0; ui.room = null; keep(); refresh(); draw(); if (note) toast(note) }

document.addEventListener('click', e => {
  const b = e.target.closest('button'), g = !b && e.target.closest('#planStage [data-room]')
  if (g) { ui.room = +g.dataset.room; return go('interior') }
  if (!b) return
  const d = b.dataset
  if (d.set) { const f = fields.get(d.set); set(d.set, f.type === 'multi' ? (s[d.set].includes(d.value) ? s[d.set].filter(x => x !== d.value) : f.options.map(o => o.id).filter(o => o === d.value || s[d.set].includes(o))) : d.value); $(`#panel [data-set="${d.set}"][data-value="${d.value}"]`)?.focus({ preventScroll: true }) }
  else if (d.step && d.by) { const f = fields.get(d.step), v = Math.max(f.min, Math.min(f.max, s[d.step] + +d.by)), was = s[d.step]; set(d.step, v); if (s[d.step] === was && +d.by > 0 && was < f.max) toast(`${t('roomsLimit')}: ${was}`); $(`[data-step="${d.step}"][data-by="${d.by}"]`)?.focus({ preventScroll: true }) }
  else if (d.jump) { const x = $(`details[data-step="${d.jump}"]`); x.open = true; jumpTo(x) }
  else if (d.mode) { if (d.mode === 'interior') ui.room = null; go(d.mode) }
  else if (d.level && !d.levelrooms) { ui.level = +d.level; ui.room = null; ui.sheet = 'plan'; drawViewList(); draw() }
  else if (d.room) { ui.room = +d.room; go('interior') }
  else if (d.sheet) { ui.sheet = d.sheet; drawViewList(); draw() }
  else if (b.id === 'wholeFloor') { ui.room = null; drawViewList(); draw() }
  else if (b.id === 'currency') { ui.currency = ui.currency === 'AMD' ? 'USD' : 'AMD'; store('currency', ui.currency); shown = 0; refresh(false) }
  else if (b.id === 'undo') { const p = past.pop(); if (p) { s = p; keep(); refresh(); draw() } }
  else if (b.id === 'save') toast(store('saved', s) ? t('designSaved') : t('saveError'))
  else if (b.id === 'restore') { const o = read('saved'); o ? replace(sanitize(o), t('designRestored')) : toast(t('noSaved')) }
  else if (b.id === 'reset') replace(sanitize({ ...defaults, base: 'custom' }), t('designReset'))
})
// The sticky price bar and, on phones, the sticky picture cover the top of the panel.
function jumpTo(x) {
  const mobile = matchMedia('(max-width:760px)').matches, box = $('#properties'), over = mobile ? (getComputedStyle($('#stage')).position === 'sticky' ? $('#stage').offsetHeight : 0) + $('#jump').offsetHeight + 8 : $('#jump').offsetHeight + $('#priceBar .priceMain').offsetHeight + 14
  if (mobile) scrollTo({ top: x.getBoundingClientRect().top + scrollY - over, behavior: 'smooth' }); else box.scrollTo({ top: x.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - over, behavior: 'smooth' })
}
// Dragging follows the pointer. A key press or an assistive tool moves the area to the next size that exists.
let dragging = false
panel.addEventListener('pointerdown', e => { dragging = e.target.type === 'range' }); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { dragging = false })
function byKey(input) {
  const want = +input.value, now = s.area; if (dragging || reno() || want === now) return want
  return Math.abs(want - now) > 1 && houseArea(change2(want)) !== now ? want : nextArea(s, Math.sign(want - now)) ?? now
}
const change2 = area => { const q = structuredClone(s); change(q, 'area', area); return q }
panel.addEventListener('input', e => { const d = e.target.dataset; if (d.range) { set(d.range, d.range === 'area' ? byKey(e.target) : +e.target.value, true); if (d.range === 'area' && !dragging) e.target.value = s.area } else if (d.mort) { ui.mort[d.mort] = +e.target.value; store('mortgage', ui.mort); drawMortgage(estimate(s, prices).total) } })
document.addEventListener('change', e => {
  const x = e.target, d = x.dataset
  if (d.range) { set.live = false; for (const r of $$('[data-range]', panel)) { if (r.dataset.range === 'area') [r.min, r.max] = areaRange(s); r.value = s[r.dataset.range] }; refresh(); $(`[data-range="${d.range}"]`)?.focus({ preventScroll: true }) }
  else if (d.number) { const f = fields.get(d.number); set(d.number, Math.max(f.min, Math.min(f.max, Math.round(+x.value || f.min)))); refresh() }
  else if (d.check) { set(d.check, x.checked); $(`[data-check="${d.check}"]`)?.focus({ preventScroll: true }) }
  else if (x.id === 'furniture') { ui.furniture = x.checked; draw() }
  else if (x.id === 'startFrom') { const h = houses.find(q => q.id === x.value); replace(h ? fromHouse(h) : sanitize({ ...defaults, base: 'custom' })) }
})
panel.addEventListener('toggle', e => { if (e.target.dataset.step === 'summary') drawSummary() }, true)

// The request receives the whole design as plain text.
const asText = () => { const e = estimate(s, prices); const area = s.service === 'renovation' ? s.area : houseArea(s), c = plotConflict(s); return { title: designTitle(area), area, text: `Проект из 3D-конструктора${s.base !== 'custom' ? ` (на основе «${houses.find(h => h.id === s.base).name.ru}»)` : ''}\nПримерная стоимость на сайте: ${money(e.total)}${c ? `\nВнимание: дом занимает ${c.house} м² земли, участок ${c.plot} м²` : ''}\n\n${choices('ru').map(([, n, x]) => `${n}: ${x === '✓' ? 'да' : x}`).join('\n')}` } }
setAttachment(asText); wireForms()
// A tab left in the background must not replace the newer design of another tab.
addEventListener('pagehide', () => { const d = read('design'); if (!d || JSON.stringify(d) === JSON.stringify(s)) store('designText', asText()) })
refresh(); draw()
if (DEMO) window.__designer = { get state() { return s }, set, stage, ui, go, estimate: () => estimate(s, prices), hasBasement }
