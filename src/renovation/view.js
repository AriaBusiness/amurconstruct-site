// HTML of the apartment viewer. The page template draws the first state with it and the browser draws every next one.
// c: { p, bank, t, lang, img(key, size), file(path), s } where s is the state of the viewer.
import { icon } from '../lib/icons.js'
import { esc } from '../lib/i18n.js'
import { bedsOf, frameRooms, paired, paper, roomButtons, roomName, scaled, sheetOf, types, words } from './model.js'

export const styles = ['Modern Classic', 'Contemporary', 'Japandi']
const two = n => String(n).padStart(2, '0'), press = on => ` aria-pressed="${!!on}"`
const btn = (act, html, cls = '', title = '', extra = '') => `<button type="button" data-r="${act}"${cls ? ` class="${cls}"` : ''}${title ? ` aria-label="${esc(title)}" title="${esc(title)}"` : ''}${extra}>${html}</button>`
const orb = (act, ic, title) => btn(act, icon(ic), 'orb', title)
const out = (url, text) => `<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${text}${icon('go')}</a>`

// The state a visitor meets first. idx: variant, pic: picture of the album, room: -1 is the whole apartment.
export const firstState = p => ({ idx: 0, tab: 'album', style: p.style, pic: 0, room: -1, day: true, entry: false, doors: false, check: false, tilt: false, split: false, pair: 2, at: 50, zoom: 1, pins: true, large: false })
export const variant = c => c.p.vs[c.s.idx]
export const album = (c, style = c.s.style) => variant(c).albums[style]
export const shot = (c, style = c.s.style) => { const keys = album(c, style), r = c.bank[album(c)[c.s.pic]]?.r; return style === c.s.style ? keys[c.s.pic] : keys.find(k => c.bank[k].r === r) || keys[0] }
export const partner = s => s.pair === s.style ? (s.style + 1) % 3 : s.pair
const roomOf = (c, type, kit) => roomName(c.t, type, kit)
// Style ideas were drawn for somebody else's room, so the text for them never promises this apartment.
const alt = (c, key, style) => `${c.p.name} · ${styles[style]} · ${roomOf(c, c.bank[key].r)}`

// A picture at its own size. The original is never replaced by a small copy and never enlarged.
const original = (c, key, style, first) => { const b = c.bank[key]; return `<picture><source type="image/avif" srcset="${c.img(key)}.avif"><img class="aImage rScene" src="${c.img(key)}.webp" width="${b.width}" height="${b.height}" alt="${esc(alt(c, key, style))}"${first ? ' fetchpriority="high"' : ''} decoding="async"></picture>` }
const tiny = (c, key, cls) => `<img class="${cls}" src="${c.img(key)}-160.webp" width="160" height="${Math.round(160 * c.bank[key].height / c.bank[key].width)}" alt="" loading="lazy" decoding="async">`
const medium = (c, key) => `<picture><source type="image/avif" srcset="${c.img(key)}-480.avif"><img src="${c.img(key)}.webp" alt="" width="${c.bank[key].width}" height="${c.bank[key].height}" loading="lazy" decoding="async"></picture>`
export const curtain = (c, html, back) => `<span class="duet" style="--slice:${c.s.at}%"><span class="dRight">${html}</span><input type="range" min="0" max="100" step="1" value="${c.s.at}" class="dRange" aria-label="${c.t('aCompare')}"><span class="dBoundary"><b>${icon('left')}${icon('right')}</b></span><span class="dPair"><span>${styles[c.s.style]}</span>${btn('swap', styles[partner(c.s)] + icon('refresh'), 'dSwap', `${c.t('aSwap')}: ${styles[partner(c.s)]}`)}</span>${btn(back, icon('close') + c.t('aDone'), 'dDone')}</span>`

function albumHTML(c, first) {
  const { t, s } = c, keys = album(c), cur = keys[s.pic], room = roomOf(c, c.bank[cur].r), rest = keys.map((k, i) => i).filter(i => i !== s.pic).slice(0, 2)
  const width = s.split ? Math.min(c.bank[cur].width, c.bank[shot(c, partner(s))].width) : c.bank[cur].width, story = !s.split && width <= 768 && rest.length === 2
  if (s.split) return `<div class="aCompare" style="--nat:${width}px">${original(c, cur, s.style)}${curtain(c, original(c, shot(c, partner(s)), partner(s)), 'split')}</div>`
  return `<div class="aLayout${story ? ' aStory' : ''}" style="--nat:${width}px"><div class="aHero">${original(c, cur, s.style, first)}<div class="rOver"><span>${styles[s.style]} · ${room}</span><span class="aCount">${two(s.pic + 1)} / ${two(keys.length)}</span></div><div class="rPagers">${orb('prev', 'left', t('prev'))}${orb('next', 'right', t('next'))}</div></div>${story ? `<div class="aRail">${rest.map(i => { const r = roomOf(c, c.bank[keys[i]].r); return btn('pic:' + i, `${medium(c, keys[i])}<span>${r}</span>`, 'aSub', r) }).join('')}</div>` : ''}</div>`
}
// Some drawings have wide empty margins; the frame hides them without touching the picture itself.
const drawing = (c, s) => { const f = s.frame; return `<img draggable="false" alt="${esc(c.p.name)} · ${words(c.t, c.lang).kind(s)}" src="${c.file(s.pic)}"${f ? ` style="position:absolute;max-width:none;height:auto;top:${f[3]}%;left:${f[2]}%;width:${f[1]}%"` : ''}>` }
const noDrawing = (c, s) => `<div class="rNoPlan">${icon('plan')}<p>${c.t('aPlanAtSource')}</p><a class="pill dark" target="_blank" rel="noopener noreferrer" href="${esc(s.url)}">${c.t('aPlanOpen')}${icon('go')}</a></div>`
const zoomKeys = t => orb('in', 'plus', t('aIn')) + orb('out', 'minus', t('aOut')) + orb('reset', 'refresh', t('aReset'))

function modelHTML(c, rs) {
  const { t, s, p } = c, v = variant(c), sheet = sheetOf(p, v), live = s.tab === 'model', whole = s.room < 0
  const room = whole ? '' : ' · ' + roomOf(c, rs[s.room].type, rs[s.room].kit)
  let html = `<canvas tabindex="${live ? 0 : -1}" id="rCanvas" aria-label="${esc(p.name)} · 3D · ${styles[s.style]}${room}"></canvas><p class="rWait" id="rWait" role="status">${t('aWait')}</p>${whole && s.doors && live ? '<div class="aGates" aria-hidden="true" id="aGates"></div>' : ''}
<div class="rOver"><span>${styles[s.style]}${room}</span>${btn('light', icon(s.day ? 'moon' : 'sun') + t(s.day ? 'aEvening' : 'aDay'), 'rLight')}</div>${live ? `<div class="rZoom">${zoomKeys(t)}</div><span class="rDrag" id="rDrag">${icon('spin')}${t('aDrag')}</span>` : ''}`
  if (whole && s.check && live) {
    const mark = sheet.floor && v.x != null ? `<b class="rPin" style="left:${v.x}%;top:${v.y}%">${v.pin}</b>` : ''
    html = `${c.p.drawings ? btn('tab:plan', `<span style="--ar:${paper(sheet)};aspect-ratio:${paper(sheet)}">${drawing(c, sheet)}${mark}</span>`, 'aDrawing', t('aPlan')) : `<div class="aDrawing">${noDrawing(c, sheet)}</div>`}<div class="aViewport">${html}</div>`
  }
  return html
}
function planHTML(c) {
  const { t, s, p } = c, v = variant(c), sheet = sheetOf(p, v), w = words(t, c.lang)
  if (!p.drawings) return noDrawing(c, sheet)
  return `<div class="rPlan" id="rPlan" tabindex="0" role="group" aria-label="${t('aPlan')}"><div class="rSheet" id="rSheet" style="--ra:${paper(sheet)};aspect-ratio:${paper(sheet)};--rz:${s.zoom}">${drawing(c, sheet)}${sheet.floor && s.pins ? p.vs.map((a, i) => a.sh !== v.sh || a.x == null ? '' : btn('pin:' + i, String(a.pin), 'rPin', w.full(p, a), `${press(i === s.idx)} style="left:${a.x}%;top:${a.y}%"`)).join('') : ''}</div></div><div class="rZoom">${zoomKeys(t)}</div>`
}

export function tabsHTML(c) {
  const { t, s } = c
  return [['album', 'photo', 'aPhotos'], ['model', 'cube', 'aModel'], ['plan', 'layers', 'aPlan']].map(([k, ic, n]) => btn('tab:' + k, icon(ic) + t(n), '', '', press(s.tab === k || k === 'album' && s.tab === 'frame'))).join('') + orb('large', s.large ? 'shrink' : 'toScreen', t(s.large ? 'aShrink' : 'aFull')) // ui: aPhotos aModel aPlan aShrink aFull
}
export function modesHTML(c) {
  const { t, s, p } = c
  if (s.tab === 'plan') return ''
  if (s.tab === 'album' || s.tab === 'frame') return `<div class="aModes aActions">${btn('tab:album', icon('photo') + t(paired(p, s.idx) ? 'aVisuals' : 'aIdeas'), '', '', press(s.tab === 'album'))}${btn('tab:frame', icon('cube') + t('aFrame'), '', '', press(s.tab === 'frame'))}${s.tab === 'album' && !s.split ? btn('split', icon('compare') + t('aCompare'), 'aEnd') : ''}${s.split ? '' : btn('match', icon('spin') + t('aOpen3d'), 'aAction')}</div>` // ui: aVisuals aIdeas
  const whole = s.room < 0
  return `<div class="aModes">${btn('top', icon('layers') + t('aTop'), '', '', press(whole && !s.tilt))}${btn('orbit', icon('cube') + t('aOrbit'), '', '', press(whole && s.tilt))}${btn('entrance', icon('home') + t('aEntrance'), '', '', press(s.entry))}${whole ? btn('doors', icon('door') + t('aDoors'), '', '', press(s.doors)) + btn('check', icon('plan') + t('aCheck'), 'aEnd', '', press(s.check)) : btn('tab:frame', icon('photo') + t('aFrame'), 'aEnd')}</div>`
}
export const stageHTML = (c, first) => c.s.tab === 'album' ? albumHTML(c, first) : c.s.tab === 'plan' ? planHTML(c) : modelHTML(c, scaled(c.p, variant(c)))

// Buttons under the picture: thumbnails, rooms or tools of the plan.
export function roomsHTML(c) {
  const { t, s, p } = c, v = variant(c), sheet = sheetOf(p, v)
  const quick = `<label class="rQuick">${t('aStyleShort')}<select id="rQuick">${styles.map((n, i) => `<option value="${i}"${s.style === i ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`
  if (s.tab === 'album') return album(c).map((k, i) => { const r = roomOf(c, c.bank[k].r); return btn('pic:' + i, `${tiny(c, k, 'aTiny')}<span>${r}</span>`, 'aThumb', r, press(i === s.pic)) }).join('') + quick
  if (s.tab === 'plan') return (p.vs.length > 1 ? `<div class="aNavigation">${orb('unit:-1', 'left', t('prev'))}<span>${s.idx + 1} / ${p.vs.length}</span>${orb('unit:1', 'right', t('next'))}</div>` : '') + (sheet.floor && p.drawings ? btn('pins', t(s.pins ? 'aPinsOff' : 'aPinsOn'), '', '', press(s.pins)) : '') + btn('tab:model', icon('cube') + t('aSee3d'), 'rNext') + out(sheet.url, sheet.pdf ? `PDF · ${t('aPage')} ${sheet.pdf}` : t('aOriginal')) // ui: aPinsOff aPinsOn
  const rs = scaled(p, v)
  if (s.tab === 'frame') { const all = frameRooms(v); const same = i => all.filter(q => rs[q].type === rs[i].type && rs[q].kit === rs[i].kit); return all.map(i => btn('room:' + i, roomOf(c, rs[i].type, rs[i].kit) + (same(i).length > 1 ? ' ' + (same(i).indexOf(i) + 1) : ''), '', '', press(s.room === i))).join('') + quick }
  return btn('room:-1', t('aWhole'), '', '', press(s.room === -1)) + roomButtons(rs).map(b => btn('room:' + b.i, roomOf(c, b.type, b.kit) + (b.no ? ' ' + b.no : ''), '', '', press(s.room === b.i && !s.entry))).join('') + quick
}
export function hintText(c) {
  const { t, s, p } = c, v = variant(c), floor = sheetOf(p, v).floor
  if (s.entry && s.tab === 'model') return t(v.level === 2 ? 'aHintUpper' : 'aHintEntry') // ui: aHintUpper aHintEntry
  if (s.tab === 'album') return t(paired(p, s.idx) ? 'aHintPair' : 'aHintIdea') // ui: aHintPair aHintIdea
  if (s.tab === 'frame') return t('aHintFrame')
  return t(s.tab === 'plan' ? floor ? 'aHintPins' : 'aHintPlan' : floor ? 'aHintZone' : 'aHintModel') // ui: aHintPins aHintPlan aHintZone aHintModel
}
// Small drawings of all sheets, shown next to the plan.
export function stripHTML(c) {
  const { s, p } = c, w = words(c.t, c.lang)
  if (s.tab !== 'plan' || !p.sheets.length || !p.drawings) return ''
  return [...new Set(p.vs.map(v => v.sh))].map(sh => { const i = p.vs.findIndex(v => v.sh === sh), v = p.vs[i]; return btn('pin:' + i, `<img loading="lazy" decoding="async" src="${c.file(sheetOf(p, v).mini || sheetOf(p, v).pic)}" alt="" width="83" height="51"><small>${w.place(sh)}</small>`, '', w.full(p, v), press(variant(c).sh === sh)) }).join('')
}
export function factsHTML(c) {
  const { t, s, p } = c, v = variant(c), w = words(t, c.lang), warn = v.unsure ? t('aUnsure') : v.differs ? (v.differs === 'balcony' ? t('aDiffersBalcony') : t('aDiffers')) : v.sh ? '' : p.remark
  return `<div class="rFacts"><span>${esc([w.kind(sheetOf(p, v)), w.label(p, v)].filter(Boolean).join(' · '))}</span><strong>${[w.area(v), w.beds(bedsOf(v))].filter(Boolean).join(' · ')}</strong></div>${warn ? `<p class="rWarn">${warn}</p>` : ''}`
}
export const looksHTML = c => styles.map((n, i) => btn('style:' + i, `${tiny(c, shot(c, i), 'aLook')}<span>${n}</span><i>${c.s.style === i ? icon('check') : ''}</i>`, '', '', press(c.s.style === i))).join('')
