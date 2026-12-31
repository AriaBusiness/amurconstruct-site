// 3D checks in a real browser: node tests/browser/scene.mjs [h084 h320 ... | designer]   (site on :4173)
// LITE=1 uses the low-memory mode. SHOTS=folder saves a picture of every view.
import fs from 'node:fs'
import { launch } from '../../tools/browser.mjs'
import { houses } from '../../src/data/houses.js'
import { houseSlug } from '../../src/pages/routes.js'
const SITE = process.env.SITE || 'http://localhost:4173', args = process.argv.slice(2), ids = args.filter(a => /^h\d/.test(a)), shots = process.env.SHOTS
let fails = 0, passes = 0; const ok = (v, name) => { v ? passes++ : (fails++, console.log('FAIL', name)) }
if (shots) fs.mkdirSync(shots, { recursive: true })
const b = await launch(), p = await b.page({ w: +process.env.W || 1200, h: +process.env.H || 760 })
await p.go(SITE + '/robots.txt', 30); if (process.env.LITE) await p.js("localStorage['amur:lite']=''+Date.now()")
const settle = async (first) => { for (let i = 0; i < 80; i++) { await p.sleep(150); const r = await p.js(`(()=>{const s=window.__stage;return s?.dead?'dead':s?.viewer&&s.viewer.info.sample>=${first ? 6 : 4}&&document.querySelector('#stageStatus').hidden?'ok':''})()`); if (r) return r } return 'timeout' }
// Share of pixels that differ from the first one: an empty picture gives almost zero.
const filled = () => p.js(`(()=>{const c=document.querySelector('#model canvas'),d=document.createElement('canvas');d.width=80;d.height=50;const x=d.getContext('2d');x.drawImage(c,0,0,80,50);const q=x.getImageData(0,0,80,50).data;let lo=255,hi=0;for(let i=0;i<q.length;i+=4){const v=q[i]+q[i+1]+q[i+2];lo=Math.min(lo,v/3);hi=Math.max(hi,v/3)}return hi-lo})()`)
const check = async (name, first) => { const r = await settle(first); if (r === 'dead') { console.log('FAIL', name, 'graphics memory is over'); await b.close(); process.exit(4) } ok(r === 'ok', name + ' ' + r); if (shots) await p.shot(`${shots}/${name.replaceAll(' ', '-')}.jpg`); return p.js('JSON.stringify(window.__stage.viewer.info)').then(JSON.parse) }
if (!args.includes('designer') || ids.length) for (const h of ids.length ? houses.filter(q => ids.includes(q.id)) : houses) {
  await p.go(`${SITE}/ru/proekty-domov/${houseSlug(h)}/#3d`, 50); const t0 = Date.now(), i = await check(h.id + ' outside', true); const ms = Date.now() - t0
  ok(i.geometries > 20, `${h.id} ${JSON.stringify(i)}`)
  await p.js("document.querySelector('#mode [data-mode=interior]').click()"); await check(h.id + ' floor')
  const rooms = await p.js("[...document.querySelectorAll('.roomRow')].map(e=>[+e.dataset.level,+e.dataset.room,e.textContent.trim().slice(0,30)])")
  for (const [level, room, title] of process.env.QUICK ? rooms.slice(0, 2) : rooms) { await p.js(`document.querySelector('.roomRow[data-level="${level}"][data-room="${room}"]').click()`); await check(`${h.id} room ${level} ${room}`) }
  // Materials of every room stay cached, but a second visit to the same rooms must not add anything.
  const visit = async list => { let i; for (const [level, room] of list) { await p.js(`document.querySelector('.roomRow[data-level="${level}"][data-room="${room}"]').click()`); i = await check(`${h.id} room ${level} ${room}`) } return i }
  const some = rooms.slice(0, 3), once = await visit(some), twice = await visit(some)
  ok(twice.geometries <= once.geometries && twice.textures <= once.textures, `${h.id} memory grows ${once.geometries}/${once.textures} -> ${twice.geometries}/${twice.textures}`)
  await p.js("document.querySelector('#mode [data-mode=structure]').click()"); const f = await check(h.id + ' structure')
  await p.js("document.querySelector('#mode [data-mode=\"3d\"]').click()"); const again = await check(h.id + ' outside again'); await p.js('window.__stage.setEvening(true)'); await check(h.id + ' evening'); await p.js('window.__stage.setEvening(false)')
  ok(again.geometries <= i.geometries * 1.6 && again.textures <= i.textures + 60, `${h.id} memory ${i.geometries}/${i.textures} -> ${again.geometries}/${again.textures}`)
  console.log(h.id, `first picture ${ms} ms, ${i.geometries} meshes, ${i.textures} textures, ${rooms.length} rooms`)
}
const errors = [...new Set(p.logs)].filter(l => !/favicon/.test(l)); ok(!errors.length, 'console: ' + errors.slice(0, 2).join(' | ').slice(0, 300))
console.log(`${args.join(' ')}: ${passes} passed, ${fails} failed`); await b.close(); process.exit(fails ? 1 : 0)
