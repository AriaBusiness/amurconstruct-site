// The picture area shared by the house pages and the designer: starts 3D on demand, owns the tools.
import { $, base, read, store, t, toast } from './common.js'

const webgl = () => { try { const c = document.createElement('canvas').getContext('webgl2'); c?.getExtension('WEBGL_lose_context')?.loseContext(); return !!c } catch { return false } }
export function createStage({ label, onFail, onTouch } = {}) {
  const stage = $('#stage'), host = $('#model'), status = $('#stageStatus'), hint = $('#hint'), tools = $('#toolset'), night = $('#evening'), studio = $('#studio')
  let engine = null, viewer = null, starting = null, last = null, lite = Date.now() - read('lite', 0) < 864e5, evening = false, waitTimer, losses = 0, dead = false, seen = false
  const say = text => { clearTimeout(waitTimer); if (text) waitTimer = setTimeout(() => { status.textContent = text; status.hidden = false }, seen ? 450 : 0); else status.hidden = true }
  function fail() { dead = true; say(''); viewer?.dispose(); viewer = null; host.hidden = true; tools.hidden = night.hidden = hint.hidden = true; toast(t('no3d')); onFail?.() }
  const start = () => starting ??= (async () => {
    if (!webgl()) throw Error('no webgl2')
    engine ??= await import('./engine.js')
    viewer = engine.createViewer(host, { base: base + 'assets/', label, lite, wheel: 'ctrl',
      onTouch() { hint.hidden = true; syncSpin(); onTouch?.() }, onBusy(on) { say(on ? t('loading') : '') }, onStill() { seen = true; stage.dataset.still = 1 },
      // The graphics card ran out of memory: start again with smaller textures, then give up.
      onLost() { if (losses++ || lite) return fail(); lite = true; store('lite', Date.now()); const old = viewer; viewer = null; starting = null; setTimeout(() => { old.dispose(); if (last) render(last) }, 300) } })
    return viewer
  })().catch(e => { starting = null; fail(); throw e })
  async function render(p) {
    last = p; if (dead) return false
    host.hidden = false; delete stage.dataset.still
    if (!viewer) say(t('loading'))
    try { const v = await start(); if (last !== p) return true; await v.show({ ...p, evening: evening && p.mode !== 'frame' && p.mode !== 'inside' }); window.__stage = api } catch (e) { console.warn(e); if (!dead) fail(); return false }
    if (last !== p) return true
    say('')
    const room = p.mode === 'room'
    tools.hidden = false; night.hidden = p.mode === 'frame' || p.mode === 'inside'; tools.dataset.mode = p.mode
    if (!read('hinted')) { $('span', hint).textContent = t(room ? 'look' : 'drag'); hint.hidden = false; clearTimeout(hint.timer); hint.timer = setTimeout(() => { hint.hidden = true; store('hinted', 1) }, 5000) }
    syncSpin(); return true
  }
  const syncSpin = () => $('[data-tool=spin]', tools).setAttribute('aria-pressed', !!viewer?.spinning)
  const full = on => { studio.classList.toggle('enlarge', on); document.documentElement.classList.toggle('lock', on); $('[data-tool=full]', tools).setAttribute('aria-label', t(on ? 'exitFull' : 'full')); if (on) studio.requestFullscreen?.().catch(() => { }); else if (document.fullscreenElement) document.exitFullscreen() }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) full(false) })
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && studio.classList.contains('enlarge')) full(false) })
  tools.addEventListener('click', e => {
    const k = e.target.closest('[data-tool]')?.dataset.tool; if (!k) return
    if (k === 'full') return full(!studio.classList.contains('enlarge'))
    if (!viewer) return
    ;({ spin: () => viewer.spin(!viewer.spinning), front: () => viewer.view('front'), top: () => viewer.view('top'), reset: () => { viewer.spin(false); viewer.home() }, in: () => viewer.zoom(1.25), out: () => viewer.zoom(.8) })[k]?.(); syncSpin()
  })
  const setEvening = async on => { evening = on; night.setAttribute('aria-pressed', on); night.setAttribute('aria-label', t(on ? 'day' : 'evening')); night.title = t(on ? 'day' : 'evening'); await viewer?.evening(on) }
  night.addEventListener('click', () => setEvening(!evening))
  const api = {
    render, full, setEvening, get evening() { return evening }, get viewer() { return viewer }, get dead() { return dead }, engine: async () => engine ??= await import('./engine.js'),
    hide() { last = null; host.hidden = true; tools.hidden = night.hidden = hint.hidden = true; say('') }
  }
  return api
}
