// Browser checks that do not need 3D: node tests/browser/ui.mjs [part ...]   (site on :4173)
// Requests are intercepted: nothing is ever sent.
import { launch } from '../../tools/browser.mjs'
const SITE = process.env.SITE || 'http://localhost:4173', parts = process.argv.slice(2)
let fails = 0, passes = 0
const ok = (v, name) => { if (process.env.TIME) console.log(((performance.now()) / 1000).toFixed(1), name); v ? passes++ : (fails++, console.log('FAIL', name)) }
const b = await launch(), stub = `HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, { apply: (f, c, a) => /webgl/.test(a[0]) ? null : Reflect.apply(f, c, a) });
window.__sent = []; const real = window.fetch; window.fetch = (u, o) => /^https?:/.test(String(u)) && !String(u).startsWith(location.origin) ? (window.__sent.push([String(u), o && o.body, o && o.method]), window.__reply ? Promise.resolve(window.__reply(String(u), o)) : Promise.resolve(new Response('{"success":true}', { status: 200 }))) : real(u, o);
window.$q = s => document.querySelector(s); window.$n = s => document.querySelectorAll(s).length; window.wait = n => new Promise(r => setTimeout(r, n)); window.until = async f => { for (let i = 0; i < 80 && !f(); i++) await wait(100) }; window.press = async s => { const e = typeof s === 'string' ? document.querySelector(s) : s; if (!e) throw Error('no ' + s); e.click(); await wait(60) }; window.fill = (s, v) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })) };`
async function open(url, o = {}) { const p = await b.page({ w: 1366, h: 820, ...o }); await p.S('Page.addScriptToEvaluateOnNewDocument', { source: stub }); await p.go(SITE + url, 250); p.run = code => p.js(`(async()=>{${code}})()`); return p }
const errors = p => p.logs.filter(l => !/webgl/i.test(l))
const suite = {
  async catalogue() {
    const p = await open('/ru/proekty-domov/')
    ok(await p.run('return $n(".card:not([hidden])")') === 18, '18 cards')
    for (const [f, v, n] of [['form', 'attic', 6], ['form', 'single', 6], ['form', 'double', 6]]) ok(await p.run(`fill('[data-filter=${f}]','${v}');return $n('.card:not([hidden])')`) === n, f + v)
    ok(await p.run(`await press('[data-tier=premium][type=button]');return $n('.card:not([hidden])')`) === 3, 'series + type'); ok(await p.run('return location.search') === '?tier=premium&form=double', 'filters in the address')
    ok(await p.run(`await press('.clearBtn');return $n('.card:not([hidden])')`) === 18, 'clear')
    for (const s of ['cheap', 'costly', 'small', 'large']) ok(await p.run(`fill('[data-sort]','${s}');const k='${s}'.match(/small|large/)?'area':'price',l=[...document.querySelectorAll('.card')].map(c=>+c.dataset[k]||(k==='area'?('${s}'==='small'?1e4:0):0)),q=[...l].sort((a,b)=>'${s}'.match(/small|cheap/)?a-b:b-a);return l.join()===q.join()`), 'sort ' + s)
    ok(await p.run(`const n=[];for(const e of document.querySelectorAll('[data-filter=beds] option,[data-filter=area] option')){if(!e.value)continue;fill('[data-filter='+e.parentElement.dataset.filter+']',e.value);n.push($n('.card:not([hidden])'));fill('[data-filter='+e.parentElement.dataset.filter+']','')}return n.every(x=>x>0&&x<18)&&n.length>4`), 'every size and bedroom filter finds something')
    ok(await p.run(`await press('[data-fav=h084]');await press('[data-fav=h320]');return $q('[data-favcount]').textContent==='2'&&JSON.parse(localStorage['amur:favourites']).length===2`), 'favourites')
    ok(await p.run(`await press('[data-open=favourites]');await until(()=>$q('.favItem'));await wait(300);const n=$n('.favItem');await press('#popup [data-close]');return n`) === 2, 'favourites window')
    ok(await p.run(`for(const h of ['h084','h320','h108','h096'])await press('.card [data-compare='+h+']');await wait(300);return JSON.parse(localStorage['amur:compare']).length===3&&$n('#compareDock .compareTile')===3`), 'comparison is limited to three')
    ok(await p.run(`await press('#compareDock [data-open=compare]');await until(()=>$q('.compareTable'));await wait(300);const n=$n('.compareTable thead th,.compareTable th[scope=col]');const s=$q('.compareTable').textContent;return n===3&&s.includes('AMD')&&!/undefined|NaN/.test(s)`), 'comparison table')
    ok(!errors(p).length, 'errors ' + errors(p)[0]); await p.close()
  },
  async home() {
    const p = await open('/')
    ok(await p.run(`const a=$q('[data-slidename]').textContent;await press('[data-slide="1"]');await wait(900);return $q('[data-slidename]').textContent!==a&&$q('[data-slideno]').textContent==='02'&&$q('#heroPhoto img').naturalWidth>300`), 'next photo'); ok(await p.run(`await press('[data-slide="-1"]');await wait(500);return $q('[data-slideno]').textContent`) === '01', 'previous photo')
    for (const l of ['ru', 'en', 'hy']) { const [u] = await p.run(`return [[...document.querySelectorAll('.langs a')].find(a=>a.lang==='${l}').href]`); await p.go(u, 250); ok(await p.js('document.documentElement.lang') === l, 'language ' + l) }
    ok(await p.run(`await press('.foot [data-open=callback]');await press('#popup [type=submit]');return $n('#popup .err:not([hidden])')===2&&__sent.length===0`), 'callback form checks the fields')
    ok(await p.run(`fill('#cb-name','Тест');fill('#cb-phone','+374 41 000000');await press('#popup [type=submit]');await wait(200);const m=JSON.parse(__sent[0][1]);return __sent.length===1&&$n('#popup .formNote.good')===1&&JSON.stringify(m).includes('37441000000')`), 'callback is prepared correctly'); ok(!errors(p).length, 'errors ' + errors(p)[0]); await p.close()
  },
  async request() {
    const p = await open('/ru/kontakty/')
    ok(await p.run(`await press('form.request [type=submit]');return $n('.err:not([hidden])')===2`), 'empty form'); ok(await p.run(`const f=$q('form.request').elements;f.name.value='Тест';f.phone.value='041000000';f.email.value='не почта';await press('form.request [type=submit]');const bad=$n('.err:not([hidden])');f.email.value='a@b.am';__reply=()=>new Response('{}',{status:500});await press('form.request [type=submit]');await wait(150);const e=$n('.formNote.bad');__reply=null;await press('form.request [type=submit]');await wait(150);return bad===1&&e===1&&$n('.formNote.good')===1`), 'wrong email, server failure, success'); ok(!errors(p).length, 'errors ' + errors(p)[0]); await p.close()
  },
  async house() {
    const p = await open('/ru/proekty-domov/rose-tuff/')
    ok(await p.run(`await wait(300);await press('#mode [data-mode=plan]');return !$q('#planStage').hidden&&$n('#planStage [data-room]')>4`), 'floor plan'); ok(await p.run(`const b=[...document.querySelectorAll('[data-level]')].filter(x=>x.offsetParent);await press(b.at(-1));return $n('#planStage [data-room]')>2`), 'second floor')
    ok(await p.run(`const o=[...document.querySelectorAll('#properties .offer')];await press(o[1]);return o[1].getAttribute('aria-pressed')==='true'&&o[0].getAttribute('aria-pressed')==='false'`), 'package'); ok(!errors(p).length, 'errors ' + errors(p)[0]); await p.close()
  },
  async designer() {
    const p = await open('/ru/3d-konstruktor/')
    ok(await p.run('await until(()=>window.__designer);await wait(500);return $q("#mode [data-mode=plan]").getAttribute("aria-pressed")') === 'true', 'plan is shown when 3D is not available')
    const r = await p.run(`
      const bad=[];let n=0;const D=window.__designer,look=()=>JSON.stringify(D.state);
      for(const x of document.querySelectorAll('#panel details'))x.open=true;
      for(const id of [...document.querySelectorAll('[data-check]')].map(e=>e.dataset.check)){const e=$q('[data-check="'+id+'"]');if(!e||e.checked)continue;const a=look();e.click();await wait(4);if(look()===a)bad.push('check '+id);n++}
      for(const id of [...document.querySelectorAll('.sub [data-check]')].map(e=>e.dataset.check)){const e=$q('[data-check="'+id+'"]');if(!e)continue;const a=look();e.click();await wait(4);if(look()===a)bad.push('sub '+id);n++;const e2=$q('[data-check="'+id+'"]');if(e2&&!e2.checked)e2.click()}
      const keys=[...document.querySelectorAll('[data-set]')].map(e=>[e.dataset.set,e.dataset.value]).filter(([k])=>k!=='service');
      for(const [k,v] of keys){const e=$q('[data-set="'+k+'"][data-value="'+v+'"]');if(!e)continue;const was=e.getAttribute('aria-pressed')==='true',a=look();e.click();await wait(2);const q=$q('[data-set="'+k+'"][data-value="'+v+'"]');if(!was&&look()===a&&k!=='roofShape')bad.push(k+'='+v);n++}
      for(const e of [...document.querySelectorAll('[data-range]')]){const k=e.dataset.range,a=look();const q=$q('[data-range="'+k+'"]');q.value=(+q.min+ +q.max)/2.2;q.dispatchEvent(new Event('input',{bubbles:true}));q.dispatchEvent(new Event('change',{bubbles:true}));await wait(8);if(look()===a)bad.push('range '+k);n++}
      return {bad,n}`); ok(!r.bad.length && r.n > 120, 'options ' + r.n + ' ' + r.bad.join(', '))
    ok(await p.run(`const D=__designer;await wait(900);const a=$q('#priceBar').textContent;D.set('pool',!D.state.pool);await wait(900);const c=$q('#priceBar').textContent!==a;await press('#undo');await wait(900);return c&&$q('#priceBar').textContent===a`), 'price changes at once and undo returns it')
    ok(await p.run(`const D=__designer;await press('#reset');D.set('width',15);D.set('sauna',true);const want=JSON.stringify(D.state);await press('#save');await press('#reset');const other=JSON.stringify(D.state)!==want;await press('#restore');return other&&JSON.stringify(D.state)===want`), 'save, reset, restore')
    ok(await p.run(`await press('#currency');const d=$q('#priceBar').textContent;await press('#currency');return /USD|\\$/.test(d)&&$q('#priceBar').textContent.includes('AMD')`), 'currency')
    ok(await p.run(`let n=0;for(const o of [...$q('#startFrom').options].slice(1)){fill('#startFrom',o.value);await wait(6);if(__designer.state.base===o.value)n++}return n`) === 18, 'start from each of 18 houses')
    ok(await p.run(`const m=$q('[data-mort=down]');const a=$q('.mortOut').textContent;m.value=60;m.dispatchEvent(new Event('input',{bubbles:true}));return $q('.mortOut').textContent!==a&&!/NaN/.test($q('.mortOut').textContent)`), 'mortgage'); ok(await p.run(`return !/undefined|NaN|\\[object/.test($q('.studio').textContent)`), 'texts')
    ok(await p.run(`const j=[...document.querySelectorAll('#jump button')];for(const x of j){await press(x);await wait(20)}return j.length>=13`), 'quick jump')
    const saved = await p.run('return JSON.stringify(__designer.state)'); await p.go(SITE + '/en/3d-designer/', 500); ok(await p.run('return JSON.stringify(__designer.state)') === saved, 'design survives a language change')
    await p.go(SITE + '/ru/kontakty/', 300); ok(await p.run(`return !$q('.attach').hidden`), 'design is attached to the request'); ok(await p.run(`const f=$q('form.request').elements;f.name.value='Тест';f.phone.value='041000000';await press('form.request [type=submit]');await wait(200);return JSON.stringify(__sent[0][1]).includes('3D-конструктора')`), 'request carries the design'); ok(!errors(p).length, 'errors ' + errors(p)[0]); await p.close()
  },
  async admin() {
    const p = await open('/admin/')
    ok(await p.run(`return $n('.adminTable [data-p]')`) === 36, '36 prices'); ok(await p.run(`fill('[data-p="houses.h084.turnkey"]','32 000 000');return $q('#diff').textContent.replace(/\\s/g,' ').includes('32 000 000')&&!$q('#publish').disabled`), 'price edit')
    ok(await p.run(`fill('[data-p="houses.h084.shell"]','99 000 000');const a=!$q('#errors').hidden&&$q('#publish').disabled;fill('[data-p="houses.h084.shell"]','abc');const c=$q('#publish').disabled;await press('#revert');return a&&c&&$q('#errors').hidden&&!$q('#diff').textContent.includes('32')`), 'mistakes stop publishing'); ok(await p.run(`return !/undefined|NaN/.test($q('main,body').textContent)&&[...document.querySelectorAll('.priceField span')].every(e=>!/^[a-zA-Z]+$/.test(e.textContent.trim()))`), 'labels')
    ok(await p.run(`fill('#pct','10');await press('#bulk');return $q('[data-p="houses.h084.turnkey"]').value.replace(/\\s/g,'')`) === '34400000', 'percent'); ok(await p.run(`await press('#publish');return __sent.length`) === 0, 'no key, no publishing'); ok(!errors(p).length, 'errors ' + errors(p)[0]); await p.close()
  },
  async phone() {
    for (const w of [360, 390, 768]) for (const u of ['/', '/ru/proekty-domov/', '/tneri-nakhagtser/first-light/', '/3d-konstruktor/', '/ru/stoimost-stroitelstva-doma/', '/en/contact/']) {
      const p = await open(u, { w, h: 800, mobile: w < 700, dpr: 1 }); const over = await p.run(`const v=innerWidth;return [document.documentElement.scrollWidth-v,[...document.querySelectorAll('button,a,h1,h2,h3,b,strong,p')].filter(e=>{const r=e.getBoundingClientRect();if(!r.width||e.closest('#jump,.modes,.popScroll,.vh,.skip,dialog'))return 0;return r.right>v+1||r.left<-1}).slice(0,3).map(e=>e.className+':'+e.textContent.slice(0,20))]`)
      ok(over[0] <= 0 && !over[1].length, `${u} ${w}: ${over}`); if (w === 360) { const small = await p.run(`return [...document.querySelectorAll('main button,header button,header a')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&e.offsetParent&&r.height<24&&!e.closest('.crumbs')}).slice(0,3).map(e=>e.className+':'+e.textContent.trim().slice(0,20))`); ok(!small.length, u + ' small buttons ' + small) } await p.close()
    }
    const p = await open('/3d-konstruktor/', { w: 390, h: 800, mobile: true, dpr: 1 }); ok(await p.run(`scrollTo(0,1400);await wait(200);const r=$q('#stage').getBoundingClientRect(),j=$q('#jump').getBoundingClientRect();return r.top===0&&Math.abs(j.top-r.bottom)<3`), 'picture and menu stay visible while scrolling'); ok(await p.run(`await press('#menuBtn');return $n('.mobileLinks a')`) >= 5, 'phone menu'); await p.close()
  }
}
for (const k of parts.length ? parts : Object.keys(suite)) try { console.log('·', k); await suite[k]() } catch (e) { fails++; console.log('FAIL', k, e.message.slice(0, 400)) }
console.log(`${parts.join(' ') || 'all'}: ${passes} passed, ${fails} failed`); await b.close(); process.exit(fails ? 1 : 0)
