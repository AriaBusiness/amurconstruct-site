// Every designer option must change the 3D picture: node tests/browser/designer3d.mjs [group ...]   (site on :4173)
// LITE=1 low-memory mode, SHOTS=folder saves pictures.
import fs from 'node:fs'
import { launch } from '../../tools/browser.mjs'
const SITE = process.env.SITE || 'http://localhost:4173', shots = process.env.SHOTS; if (shots) fs.mkdirSync(shots, { recursive: true })
// [mode, preparation, [[option, value], ...]]
const groups = {
  shape: ['3d', {}, [['width', 16], ['depth', 11], ['floors', '2'], ['floors', 'mansard'], ['floors', '1'], ['roofShape', 'flat'], ['roofShape', 'hip'], ['roofShape', 'gable'], ['basement', true], ['terrace', false]]],
  look: ['3d', {}, [['roofMaterial', '*'], ['roofColor', '*'], ['facade', '*'], ['trim', '*'], ['windows', '*'], ['slats', true], ['chimney', '!']]],
  garage: ['3d', {}, [['garage', '*'], ['plotArea', 600], ['plotArea', 3000], ['terrain', '*'], ['fence', true], ['fenceType', '*'], ['ev', '!'], ['cctv', '!'], ['solar', '!'], ['ac', '!']]],
  yard: ['3d', { landscape: true }, [['pool', true], ['poolShape', '*'], ['poolSize', '*'], ['poolCover', '!'], ['kitchen', true], ['kitchenType', '*'], ['gazebo', true], ['sauna', true]]],
  play: ['3d', { landscape: true }, [['kids', true], ['kidsPlayset', '!'], ['kidsSandbox', '!'], ['kidsTrampoline', '!'], ['kidsHouse', '!'], ['water', true], ['fountain', '!'], ['pond', '!'], ['waterfall', '!'], ['landscapeStyle', '*'], ['lighting', true]]],
  inside: ['interior', { floors: '2' }, [['floorMat', '*'], ['wallFinish', '*'], ['kitchenStyle', '*'], ['bathStyle', '*'], ['stairs', '*'], ['stairsMat', '*'], ['reverse', true]]]
}
let fails = 0, passes = 0; const ok = (v, n) => { v ? passes++ : (fails++, console.log('FAIL', n)) }
const b = await launch(), p = await b.page({ w: +process.env.W || 1000, h: +process.env.H || 660 }), names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(groups)
await p.go(SITE + '/robots.txt', 30); if (process.env.LITE) await p.js("localStorage['amur:lite']=''+Date.now()")
const settle = async () => { await p.sleep(180); for (let i = 0; i < 90; i++) { const r = await p.js("(()=>{const s=window.__stage;return s?.dead?'dead':s?.viewer&&document.querySelector('#stage').dataset.still&&document.querySelector('#stageStatus').hidden?'ok':''})()"); if (r === 'dead') { console.log('graphics memory is over'); await b.close(); process.exit(4) } if (r) return true; await p.sleep(120) } return false }
// A small copy of the picture; two copies are compared by their average difference.
const grab = async () => {
  const c = JSON.parse(await p.js("(()=>{const r=document.querySelector('#model').getBoundingClientRect();return JSON.stringify({x:r.x,y:r.y,width:r.width,height:r.height,scale:.25})})()"))
  const { data } = await p.S('Page.captureScreenshot', { format: 'png', clip: c })
  const s = await p.js(`(async()=>{const i=new Image();i.src='data:image/png;base64,${data}';await i.decode();const d=document.createElement('canvas');d.width=120;d.height=80;const x=d.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0,120,80);return [...x.getImageData(0,0,120,80).data].filter((v,i)=>i%4!==3).join()})()`)
  return s.split(',').map(Number)
}
const diff = (a, c) => { let n = 0; for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2]) > 14) n++; return n }
const { fields, defaults } = await import('../../src/data/options.js')
for (const g of names) {
  const [mode, start, list] = groups[g]; await p.go(SITE + '/ru/3d-konstruktor/', 60)
  await p.js(`(()=>{localStorage['amur:hinted']='1';document.head.insertAdjacentHTML('beforeend','<style>#toast,#hint,#stageStatus{opacity:0}</style>');for(const [k,v] of Object.entries(${JSON.stringify(start)}))__designer.set(k,v);__designer.go('${mode}')})()`); ok(await settle(), g + ' first picture')
  for (const [k, v] of list) for (const value of v === '*' ? fields.get(k).options.map(o => o.id) : v === '!' ? [!defaults[k], defaults[k]] : [v]) {
    if (await p.js(`JSON.stringify(__designer.state['${k}'])===${JSON.stringify(JSON.stringify(value))}`)) continue
    // The first change may turn the camera to the new object, so the picture is compared from the same place.
    await p.js(`__designer.set('${k}',${JSON.stringify(value)})`); ok(await settle(), `${k}=${value} drawn`)
    await p.js(`document.querySelector('#undo').click()`); await settle(); const was = await grab(); await p.js(`__designer.set('${k}',${JSON.stringify(value)})`); await settle(); const now = await grab()
    const d = diff(was, now); ok(d > 2, `${k}=${value} does not change the picture (${d})`); if (shots) await p.shot(`${shots}/${g}-${k}-${value}.jpg`)
  }
}
const errors = [...new Set(p.logs)].filter(l => !/favicon/.test(l)); ok(!errors.length, 'console: ' + errors.slice(0, 2).join(' | ').slice(0, 300))
console.log(`${names.join(' ')}: ${passes} passed, ${fails} failed`); await b.close(); process.exit(fails ? 1 : 0)
