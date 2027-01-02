// Local preview: builds the demo version and serves dist/ at http://localhost:4173
// --host=192.168.x.x serves the local network (to look at the site on a phone).
// --watch rebuilds after every change in src/, --nobuild serves what is already there.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { spawnSync } from 'node:child_process'

const has = n => process.argv.includes('--' + n), opt = (n, d) => process.argv.find(a => a.startsWith(`--${n}=`))?.split('=')[1] ?? d
const out = path.resolve(opt('out', 'dist')), port = +opt('port', 4173), host = opt('host', '127.0.0.1')
const build = () => spawnSync(process.execPath, ['build/build.mjs', ...process.argv.slice(2).filter(a => a === '--live')], { stdio: 'inherit' })
if (!has('nobuild')) build()
if (has('watch')) { let t; fs.watch('src', { recursive: true }, () => { clearTimeout(t); t = setTimeout(build, 200) }) }
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.png': 'image/png', '.ico': 'image/x-icon', '.glb': 'model/gltf-binary' }
http.createServer((q, r) => {
  let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname) } catch { return r.writeHead(400).end() }
  let f = path.join(out, path.normalize(p))
  if (f !== out && !f.startsWith(out + path.sep)) return r.writeHead(403).end()
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) { if (!p.endsWith('/')) return r.writeHead(301, { location: p + '/' }).end(); f = path.join(f, 'index.html') }
  const ok = fs.existsSync(f); if (!ok) f = path.join(out, '404.html')
  let body; try { body = fs.readFileSync(f) } catch { return r.writeHead(503, { 'retry-after': '3' }).end('The site is being built, try again in a few seconds') } // a build is running
  const ext = path.extname(f), head = { 'content-type': types[ext] || 'application/octet-stream', 'cache-control': /assets\/app\//.test(p) ? 'max-age=31536000, immutable' : 'max-age=600' }
  if (/html|js|css|json|svg|xml|txt/.test(ext) && /gzip/.test(q.headers['accept-encoding'] || '')) { body = zlib.gzipSync(body, { level: 6 }); head['content-encoding'] = 'gzip' }
  r.writeHead(ok ? 200 : 404, head).end(body)
}).listen(port, host, () => console.log(`http://${host === '127.0.0.1' ? 'localhost' : host}:${port}/`))
