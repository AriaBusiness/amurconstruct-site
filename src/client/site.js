// Home page, catalogue and text pages.
import { $, $$, t } from './common.js'

// Hero slides. The next pictures load only after the first interaction or when the page is idle.
const cover = $('.cover')
if (cover) {
  const slides = JSON.parse(cover.dataset.slides), box = $('#heroPhoto'); let at = 0, timer
  const srcset = s => `${s}-760.avif 760w, ${s}.avif 1360w`
  const load = i => { const m = new Image(); m.sizes = '100vw'; m.srcset = srcset(slides[i].s); return m.decode().catch(() => { }) }
  async function go(n) {
    const i = (n + slides.length) % slides.length, s = slides[i]; at = i
    await load(i); if (at !== i) return
    box.innerHTML = `<picture><source type="image/avif" srcset="${srcset(s.s)}" sizes="100vw"><img src="${s.s}.webp" width="1360" height="907" alt=""></picture>`; $('img', box).alt = s.alt; $('img', box).className = i ? 'alt' : ''
    $('[data-slidename]').textContent = s.n; $('[data-slideinfo]').textContent = `${s.a} · ${s.f}`; $('#feature').href = s.u; $('[data-slideno]').textContent = '0' + (i + 1); $('.meter').style.setProperty('--linePct', (i + 1) * 100 / slides.length + '%')
  }
  const auto = () => { clearInterval(timer); if (!matchMedia('(prefers-reduced-motion:reduce)').matches) timer = setInterval(() => { if (!document.hidden && scrollY < innerHeight * .6 && !cover.matches(':hover')) go(at + 1) }, 7000) }
  $('.meter').style.setProperty('--linePct', 100 / slides.length + '%')
  cover.addEventListener('click', e => { const b = e.target.closest('[data-slide]'); if (b) { go(at + +b.dataset.slide); auto() } })
  let x0 = null; cover.addEventListener('touchstart', e => { x0 = e.touches[0].clientX }, { passive: true }); cover.addEventListener('touchend', e => { const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 60) { go(at + (d < 0 ? 1 : -1)); auto() } }, { passive: true })
  setTimeout(auto, 4000)
}

// Catalogue: filters live in the address, so a filtered list can be shared and survives "back".
const box = $('[data-cards]')
if (box && $('[data-sort]')) {
  const cards = $$('.card', box), q = new URLSearchParams(location.search), f = { tier: q.get('tier') || '', form: q.get('form') || '', area: q.get('area') || '', beds: q.get('beds') || '', sort: q.get('sort') || '' }
  const num = (c, k) => +c.dataset[k] || 0
  const sorts = { small: (a, b) => (num(a, 'area') || 1e4) - (num(b, 'area') || 1e4), large: (a, b) => num(b, 'area') - num(a, 'area'), cheap: (a, b) => num(a, 'price') - num(b, 'price'), costly: (a, b) => num(b, 'price') - num(a, 'price') }
  function apply(save) {
    const [lo, hi] = f.area.split('-'); let n = 0, open = 0
    for (const c of cards) { const a = num(c, 'area'), rest = (!f.tier || c.dataset.tier === f.tier) && (!f.form || c.dataset.form === f.form) && (!f.beds || c.dataset.beds === f.beds), ok = rest && (!f.area || a && a >= +lo && (!hi || a <= +hi)); c.hidden = !ok; n += ok; open += rest && f.area && !a ? 1 : 0 }
    const note = $('[data-pendingnote]'); note.hidden = !open; note.textContent = open ? t('pendingHidden').replace('{n}', open) : ''
    box.append(...(sorts[f.sort] ? [...cards].sort(sorts[f.sort]) : cards))
    $('[data-count]').textContent = n; $('[data-empty]').hidden = n > 0
    for (const b of $$('[data-tier][type=button]')) b.setAttribute('aria-pressed', b.dataset.tier === f.tier)
    for (const s of $$('[data-filter]')) { s.value = f[s.dataset.filter]; s.parentElement.classList.toggle('active', !!s.value); const text = s.parentElement.firstChild; s.dataset.name ||= text.textContent; text.textContent = s.value ? `${s.dataset.name}: ${s.selectedOptions[0].textContent}` : s.dataset.name }
    const s = $('[data-sort]'); s.value = f.sort; $('[data-sortname]').textContent = s.selectedOptions[0].textContent
    $('.clearBtn').hidden = !(f.tier || f.form || f.area || f.beds)
    if (save) { const p = new URLSearchParams(Object.entries(f).filter(([, v]) => v)); history.replaceState(null, '', location.pathname + (p.size ? '?' + p : '') + location.hash) }
  }
  document.addEventListener('change', e => { const d = e.target.dataset; if (d.filter) { f[d.filter] = e.target.value; apply(1) } else if ('sort' in d) { f.sort = e.target.value; apply(1) } })
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('tier' in b.dataset) { f.tier = b.dataset.tier; apply(1) } else if ('clear' in b.dataset) { Object.assign(f, { tier: '', form: '', area: '', beds: '' }); apply(1) } })
  apply()
}
