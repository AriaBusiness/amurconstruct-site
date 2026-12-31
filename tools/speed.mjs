// Page speed on a slow phone (4 times slower processor, 1.6 Mbit/s, 150 ms): node tools/speed.mjs [url ...]
import { launch } from './browser.mjs'
const list = process.argv.slice(2), urls = list.length ? list : ['/', '/tneri-nakhagtser/', '/tneri-nakhagtser/evening-light/', '/3d-konstruktor/', '/ru/stoimost-stroitelstva-doma/']
const b = await launch()
for (const u of urls) {
  const p = await b.page({ w: 390, h: 844, mobile: true, dpr: 2 }); await p.S('Network.enable'); await p.S('Network.setCacheDisabled', { cacheDisabled: true })
  await p.S('Page.addScriptToEvaluateOnNewDocument', { source: `window.__v={lcp:0,cls:0,tbt:0};new PerformanceObserver(l=>l.getEntries().forEach(e=>{__v.lcp=e.startTime;__v.el=(e.element?.tagName||'')+' '+(e.url||'').split('/').pop()})).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput)__v.cls+=e.value})).observe({type:'layout-shift',buffered:true});new PerformanceObserver(l=>l.getEntries().forEach(e=>{__v.tbt+=Math.max(0,e.duration-50)})).observe({type:'longtask',buffered:true})${process.env.NOGL ? ";HTMLCanvasElement.prototype.getContext=new Proxy(HTMLCanvasElement.prototype.getContext,{apply:(f,c,a)=>/webgl/.test(a[0])?null:Reflect.apply(f,c,a)})" : ''}` })
  await p.S('Emulation.setCPUThrottlingRate', { rate: 4 }); await p.S('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 7.5e5 / 8 })
  await p.go((process.env.SITE || 'http://localhost:4173') + u, 5000)
  console.log(u, await p.js(`(()=>{const r=performance.getEntriesByType('resource'),n=performance.getEntriesByType('navigation')[0],k=x=>Math.round(x/1024)+' KB',s=f=>k(r.filter(f).reduce((a,e)=>a+e.transferSize,0));return JSON.stringify({FCP:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime),LCP:Math.round(__v.lcp),el:__v.el,CLS:+__v.cls.toFixed(3),TBT:Math.round(__v.tbt),html:k(n.transferSize),css:s(e=>/css/.test(e.name)),js:s(e=>/\\.js/.test(e.name)),img:s(e=>/avif|webp|jpg|svg|png/.test(e.name)),n:r.length})})()`)); await p.close()
}
await b.close(); process.exit(0)
