// Renders the pictures of the house pages from the same 3D models the visitor sees.
// node tools/renders.mjs [h320 h084 ...] [--force] [--max=2] - existing files are skipped, --max limits one run on computers with little memory.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { build } from 'esbuild'
import { writeGeometry } from '../build/forge.mjs'
import { launch } from './browser.mjs'
import { houses } from '../src/data/houses.js'
import { elevation } from '../src/lib/plans.js'

const entry = `import { createViewer } from './src/3d/viewer.js'
import * as G from '#geometry'
import { houses } from './src/data/houses.js'
window.viewer = createViewer(document.getElementById('v'), { base: '/assets/', keep: true, samples: 40, step: 1, lite: location.search === '?lite' })
window.open3 = (id, mode, code, evening, spin) => { const h = houses.find(q => q.id === id); let level = 0, room
  if (code) { const at = [0, 1].slice(0, h.form === 'single' ? 1 : 2).map(n => [n, G.scheme(h, n).rooms.filter(r => r.code === code).sort((a, b) => b.area - a.area)[0]]).find(q => q[1]); if (!at) return false; level = at[0]; room = at[1].index }
  return viewer.show({ house: h, mode, photo: '/assets/houses/' + id + '.webp', evening, pack: 'ready', furniture: true, level, room, layout: G.scheme(h, level), reset: true }), true }`
const js = (await build({ stdin: { contents: entry, resolveDir: process.cwd() }, bundle: true, write: false, format: 'esm', alias: { '#geometry': writeGeometry() }, logLevel: 'error' })).outputFiles[0].text
const types = { '.webp': 'image/webp', '.glb': 'model/gltf-binary' }
const server = http.createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname)
  if (u === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><style>body{margin:0}#v{width:100vw;height:100vh;position:relative}#v canvas{width:100%;height:100%;display:block}</style><div id=v></div><script type=module src=/e.js></script>')
  if (u === '/e.js') return r.writeHead(200, { 'content-type': 'text/javascript' }).end(js)
  const f = path.join('public', path.normalize(u)); fs.existsSync(f) ? r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f)) : r.writeHead(404).end()
})
await new Promise(r => server.listen(0, '127.0.0.1', r))
if (!process.argv.includes('--no-elevations')) for (const h of houses) for (const side of [0, 1]) {
  const f = `public/assets/houses/${h.id}-${side ? 'side' : 'front'}.webp`; if (fs.existsSync(f) && !process.argv.includes('--force')) continue
  const e = elevation(h, side); spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${e.width}x${e.height}`, '-i', '-', '-pix_fmt', 'yuv420p', '-quality', '82', f], { input: Buffer.from(e.data) })
}
const shots = [['evening', 'outside', null, true], ['living', 'room', 'l'], ['kitchen', 'room', 'k'], ['bedroom', 'room', 'b'], ['bathroom', 'room', 'h'], ['structure', 'frame']]
const only = process.argv.slice(2).filter(a => !a.startsWith('--')), force = process.argv.includes('--force')
const t0 = Date.now(), jobs = houses.filter(h => !only.length || only.includes(h.id)).flatMap(h => shots.map(s => [h.id, ...s])).filter(([id, n]) => force || !fs.existsSync(`public/assets/houses/${id}-${n}.webp`)).slice(0, +(process.argv.find(a => a.startsWith('--max='))?.slice(6) ?? 999))
console.log(jobs.length, 'pictures')
if (jobs.length) {
  process.env.WD ??= '900000'
  const b = await launch({ args: process.env.CDPLOG ? ['--enable-logging=stderr'] : [] }), p = await b.page({ w: 1200, h: 800 })
  await p.go(`http://127.0.0.1:${server.address().port}/${process.argv.includes('--lite') ? '?lite' : ''}`, 200); await p.until('window.viewer', 20000)
  for (const [id, name, mode, code, evening] of jobs) {
    if (!await p.js(`open3(${JSON.stringify(id)},'${mode}',${JSON.stringify(code ?? null)},${!!evening})`)) { console.log('no room', id, name); continue }
    await p.sleep(400); await p.until('viewer.info.sample>=viewer.info.samples', 30000); await p.sleep(350); await p.until('viewer.info.sample>=viewer.info.samples', 30000)
    if (await p.js(`!!document.querySelector('canvas')?.getContext('webgl2')?.isContextLost()`)) { console.log('graphics context lost, run the tool again'); break }
    const tmp = `.cache/shot-${process.pid}.png`; await p.shot(tmp)
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-quality', '78', '-compression_level', '6', `.cache/${id}-${name}.webp`]); fs.renameSync(`.cache/${id}-${name}.webp`, `public/assets/houses/${id}-${name}.webp`) // whole files only
    console.log(id, name, Math.round((Date.now() - t0) / 1000) + 's')
  }
  if (p.logs.length) console.log([...new Set(p.logs)].slice(0, 5).join('\n'))
  await b.close()
}
server.close(); process.exit(0)
