// Home page: two services and one living room in three styles.
import { $, $$, icon, json, t } from './common.js'
import { curtain, partner } from '../renovation/view.js'

// Links of earlier versions: #renovation, #design, #h320, #catalogue, ?tier=premium …
const old = json('old'), mark = decodeURIComponent(location.hash.slice(1)), search = new URLSearchParams(location.search)
const moved = old.houses[mark] || { renovation: old.renovation, design: old.design, home: old.catalogue, catalogue: old.catalogue, services: old.catalogue + '#services', process: old.catalogue + '#process' }[mark] || (['tier', 'form', 'area', 'beds', 'sort'].some(k => search.has(k)) ? old.catalogue + location.search + '#catalogue' : '')
if (moved) location.replace(moved)

const s = { style: 1, pair: 2, at: 50 }, looks = json('looks'), mix = $('#gMix'), visual = $('#gVisual')
let split = false
const big = i => { const p = $$('picture', visual)[i].cloneNode(true), m = $('img', p); m.className = ''; m.loading = 'eager'; return p.outerHTML }
function paint() {
  $$('[data-g^=style]').forEach((b, i) => b.setAttribute('aria-pressed', i === s.style))
  $('#gDesc').textContent = looks[s.style]
  $$('.gResult>picture img').forEach((m, i) => { m.classList.toggle('on', i === s.style); if (i === s.style) m.loading = 'eager' })
  mix.innerHTML = split ? curtain({ s, t }, big(partner(s)), 'split') : `<button type="button" class="gDivider" data-g="split">${icon('compare')}${t('aCompare')}</button>`
  visual.classList.toggle('dActive', split)
}
new IntersectionObserver((list, o) => { if (list.some(e => e.isIntersecting)) { o.disconnect(); visual.classList.add('near') } }, { threshold: .35 }).observe(visual)
document.addEventListener('click', e => {
  const b = e.target.closest('[data-g],#gMix [data-r]'); if (!b) return
  const [act, v] = (b.dataset.g || b.dataset.r).split(':')
  visual.classList.add('near')
  if (act === 'style') s.style = +v
  if (act === 'step') s.style = (s.style + +v + 3) % 3
  if (act === 'split') { split = !split; s.at = 50 }
  if (act === 'swap') s.pair = 3 - s.style - partner(s)
  paint()
  if (act === 'split' || act === 'swap') $(act === 'swap' ? '.dSwap' : split ? '.dRange' : '.gDivider', mix)?.focus({ preventScroll: true })
})
visual.addEventListener('input', e => { if (e.target.classList.contains('dRange')) { s.at = +e.target.value; e.target.parentElement.style.setProperty('--slice', s.at + '%') } })
