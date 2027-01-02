// 3D of the apartments in a real browser: node tests/browser/flat3d.mjs [modes|memory|lost|phone ...]   (site on :4173)
// SHOTS=folder saves a picture of every step.
import fs from 'node:fs'
import { launch } from '../../tools/browser.mjs'
const SITE = process.env.SITE || 'http://localhost:4173', parts = process.argv.slice(2), shots = process.env.SHOTS
let fails = 0, passes = 0; const ok = (v, name) => { v ? passes++ : (fails++, console.log('FAIL', name)) }
if (shots) fs.mkdirSync(shots, { recursive: true })
const b = await launch(), base = SITE + '/ru/remont-kvartir/'
// Counts graphics contexts and everything that is created and not deleted in them.
const spy = `window.__gl={contexts:0,live:{}};const real=HTMLCanvasElement.prototype.getContext,seen=new WeakSet();HTMLCanvasElement.prototype.getContext=function(t,a){const g=real.call(this,t,/webgl/.test(t)?{...a,preserveDrawingBuffer:true}:a);if(g&&/webgl/.test(t)&&!seen.has(g)){seen.add(g);__gl.contexts++;__gl.last=g;for(const k of ['Buffer','Texture','Framebuffer','Renderbuffer','Program','Shader']){__gl.live[k]??=0;const c=g['create'+k].bind(g),d=g['delete'+k].bind(g);g['create'+k]=(...x)=>{const o=c(...x);if(o){__gl.live[k]++;o.__mine=1}return o};g['delete'+k]=o=>{if(o?.__mine){o.__mine=0;__gl.live[k]--}return d(o)}}}return g};`
async function open(url, o = {}) { const p = await b.page({ w: 1366, h: 820, ...o }); await p.S('Page.addScriptToEvaluateOnNewDocument', { source: spy }); await p.go(url, 300); await p.until("document.readyState==='complete'&&!!document.querySelector('#rTabs button')"); await p.sleep(150); return p }
const press = (p, act) => p.js(`(()=>{const e=document.querySelector('#rView [data-r="${act}"]');if(!e)return false;e.click();return true})()`)
// Brightness range and a fingerprint of the picture.
const look = p => p.js(`(()=>{const c=document.querySelector('#rStage canvas');if(!c)return null;const d=document.createElement('canvas');d.width=60;d.height=40;const x=d.getContext('2d');x.drawImage(c,0,0,60,40);const q=x.getImageData(0,0,60,40).data;let lo=255,hi=0,h=[];for(let i=0;i<q.length;i+=4){const v=(q[i]+q[i+1]+q[i+2])/3;lo=Math.min(lo,v);hi=Math.max(hi,v);h.push(v)}return {range:hi-lo,h}})()`)
const differs = (a, c) => a && c ? a.h.reduce((n, v, i) => n + (Math.abs(v - c.h[i]) > 6), 0) / a.h.length : 1
const drawn = async (p, name) => { for (let i = 0; i < 60; i++) { await p.sleep(100); if (await p.js(`!document.querySelector('#rWait')&&!!document.querySelector('#rStage canvas')`)) break } await p.sleep(450); const v = await look(p); ok(v?.range > 60, `${name}: picture is empty ${v?.range}`); if (shots) await p.shot(`${shots}/${name}.jpg`); return v }
const errors = p => [...new Set(p.logs)].filter(l => !/favicon/.test(l))
const suite = {
  async modes() {
    for (const slug of ['novavan-residence', 'allur-residence', 'majestic-residence', 'firdus']) {
      const p = await open(base + slug + '/'); ok(await p.js(`performance.getEntriesByType('resource').every(r=>!/engine/.test(r.name))&&__gl.contexts===0`), slug + ': 3D is not loaded before it is needed')
      await press(p, 'tab:model'); const top = await drawn(p, slug + '-top')
      await press(p, 'orbit'); ok(differs(top, await drawn(p, slug + '-orbit')) > .1, slug + ': angle view'); await press(p, 'top'); await drawn(p, slug + '-top2')
      await press(p, 'doors'); ok(await p.js(`document.querySelectorAll('#aGates *').length>2`), slug + ': passages are marked'); await press(p, 'doors')
      await press(p, 'check'); ok(await p.js(`!!document.querySelector('.aTwin .aDrawing')`), slug + ': plan and model side by side'); await drawn(p, slug + '-check'); await press(p, 'check')
      await press(p, 'entrance'); await drawn(p, slug + '-entrance')
      const rooms = await p.js(`[...document.querySelectorAll('#rRooms [data-r^="room:"]')].map(e=>e.dataset.r).filter(r=>r!=='room:-1')`); ok(rooms.length > 3, slug + ' rooms ' + rooms.length)
      for (const r of rooms.slice(0, slug.startsWith('nova') || slug.startsWith('allur') ? 12 : 3)) { await press(p, r); await drawn(p, slug + '-' + r.replace(':', '')) }
      await press(p, rooms[0]); const day = await drawn(p, slug + '-day'); await press(p, 'light'); ok(differs(day, await drawn(p, slug + '-evening')) > .2, slug + ': evening'); await press(p, 'light'); await drawn(p, slug + '-day2')
      const style = await p.js(`[...document.querySelectorAll('#rLooks [data-r^=style]')].find(e=>e.getAttribute('aria-pressed')==='false').dataset.r`); await press(p, style); ok(differs(day, await drawn(p, slug + '-style')) > .1, slug + ': another style'); ok(await p.js(`document.querySelector('#rRooms [data-r="${rooms[0]}"]').getAttribute('aria-pressed')==='true'`), slug + ': the room stays after a change of style')
      const before = await look(p); await p.js(`(()=>{const c=document.querySelector('#rStage canvas'),r=c.getBoundingClientRect(),e=(t,x)=>c.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:1,pointerType:'mouse',button:0,buttons:1,clientX:r.left+x,clientY:r.top+200}));e('pointerdown',500);for(let i=1;i<9;i++)e('pointermove',500-i*25);e('pointerup',300)})()`); await p.sleep(400); ok(differs(before, await look(p)) > .1, slug + ': turning with the mouse')
      const q = await look(p); await press(p, 'in'); await press(p, 'in'); await p.sleep(300); ok(differs(q, await look(p)) > .1, slug + ': zoom'); await press(p, 'reset'); await p.sleep(400); ok(differs(before, await look(p)) < .05, slug + ': reset returns the first view')
      await press(p, 'tab:frame'); await drawn(p, slug + '-frame'); ok(await p.js('__gl.contexts') === 1, `${slug}: one graphics context, now ${await p.js('__gl.contexts')}`); ok(!errors(p).length, slug + ' console: ' + errors(p)[0]); await p.close()
    }
  },
  async memory() {
    const p = await open(base + 'novavan-residence/#t=3d'); await drawn(p, 'memory-start'); const live = () => p.js('({...__gl.live,contexts:__gl.contexts})'), heap = async () => { await p.S('HeapProfiler.enable'); await p.S('HeapProfiler.collectGarbage'); return (await p.S('Runtime.getHeapUsage')).usedSize / 1e6 }
    const round = async () => { for (const a of ['room:0', 'style:1', 'room:3', 'style:2', 'tab:plan', 'tab:model', 'room:4', 'style:0', 'tab:album', 'tab:model']) { await press(p, a); await p.sleep(220) } await drawn(p, 'memory') }
    await round(); const a = await live(), m = await heap(); for (let i = 0; i < 3; i++) await round(); const c = await live(), n = await heap()
    ok(c.contexts === 1, 'contexts ' + c.contexts); for (const k of ['Buffer', 'Texture', 'Framebuffer', 'Renderbuffer', 'Program']) ok(c[k] <= a[k] + 1, `${k} grows ${a[k]} -> ${c[k]}`); ok(n < m + 12, `memory ${m.toFixed(1)} -> ${n.toFixed(1)} MB`)
    console.log(`after 10 openings ${JSON.stringify(a)} ${m.toFixed(1)} MB, after 40 ${JSON.stringify(c)} ${n.toFixed(1)} MB`); ok(!errors(p).length, 'console: ' + errors(p)[0]); await p.close()
  },
  async lost() {
    const p = await open(base + 'allur-residence/#t=3d'); await drawn(p, 'lost-before')
    await p.js(`window.__ext=__gl.last.getExtension('WEBGL_lose_context');__ext.loseContext();1`); await p.sleep(500); ok(await p.js(`(()=>{const e=document.querySelector('#rWait');return !!e&&!e.hidden&&e.textContent.length>10})()`), 'lost graphics memory is explained')
    await p.js('__ext.restoreContext();1'); await p.sleep(900); await drawn(p, 'lost-after'); await press(p, 'tab:album'); ok(await p.js(`!!document.querySelector('.aHero .aImage')`), 'pictures keep working'); await p.close()
    const q = await b.page({ w: 1200, h: 800 }); await q.S('Page.addScriptToEvaluateOnNewDocument', { source: `HTMLCanvasElement.prototype.getContext=new Proxy(HTMLCanvasElement.prototype.getContext,{apply:(f,c,a)=>/webgl/.test(a[0])?null:Reflect.apply(f,c,a)})` }); await q.go(base + 'allur-residence/#t=3d', 1200)
    ok(await q.js(`(()=>{const c=document.querySelector('#rStage canvas');if(!c)return false;const d=c.getContext('2d')?.getImageData(0,0,c.width,c.height).data;return !!d&&new Set(d.filter((v,i)=>i%397===0)).size>3&&document.querySelector('#rHint').textContent.length>10})()`), 'without 3D a flat scheme and a note are shown'); if (shots) await q.shot(shots + '/no-webgl.jpg'); ok(!errors(q).length, 'console: ' + errors(q)[0]); await q.close()
  },
  async phone() {
    for (const w of [320, 390]) { const p = await open(SITE + '/bnakaranneri-veranorogum/allur-residence/', { w, h: 760, mobile: true, dpr: 2 }); await press(p, 'tab:model'); await drawn(p, `phone-${w}-top`); await press(p, 'room:8'); const a = await drawn(p, `phone-${w}-living`)
      ok(await p.js('document.documentElement.scrollWidth<=innerWidth'), w + ' width'); ok(await p.js(`getComputedStyle(document.querySelector('#rStage canvas')).touchAction`) === 'pan-y', 'the page scrolls over the picture')
      await p.js(`(()=>{const c=document.querySelector('#rStage canvas'),r=c.getBoundingClientRect(),e=(t,x)=>c.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:1,pointerType:'touch',isPrimary:true,button:0,buttons:1,clientX:r.left+x,clientY:r.top+100}));e('pointerdown',200);for(let i=1;i<9;i++)e('pointermove',200-i*15);e('pointerup',80)})()`); await p.sleep(400); ok(differs(a, await look(p)) > .1, w + ': turning with a finger')
      await press(p, 'large'); await p.sleep(400); ok(await p.js(`(()=>{const r=document.querySelector('#rStage').getBoundingClientRect();return r.height>innerHeight*.45&&r.right<=innerWidth+1&&document.querySelector('#rView').scrollWidth<=innerWidth})()`), w + ': full screen'); if (shots) await p.shot(`${shots}/phone-${w}-large.jpg`); await press(p, 'large'); ok(!errors(p).length, 'console: ' + errors(p)[0]); await p.close() }
  }
}
for (const k of parts.length ? parts : Object.keys(suite)) try { await suite[k]() } catch (e) { fails++; console.log('FAIL', k, e.message.slice(0, 300)) }
console.log(`${parts.join(' ') || 'all'}: ${passes} passed, ${fails} failed`); await b.close(); process.exit(fails ? 1 : 0)
