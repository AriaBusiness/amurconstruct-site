// Brings the apartment catalogue into the site: data, drawings and interior pictures in the sizes the pages need.
// node tools/renovation.mjs <folder with src/data and assets> [--data]   --data copies only the texts and numbers
// Pictures that exist are skipped. The source pictures are never enlarged.
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const from = process.argv[2]
if (!from) throw Error('Folder of the package is missing')
const data = 'src/data/renovation', out = 'public/assets/renovation', read = f => JSON.parse(fs.readFileSync(path.join(from, f), 'utf8'))
const short = v => typeof v === 'string' && v.startsWith('assets/') ? v.slice(7) : v
const save = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, (k, x) => short(x)) + '\n') }

const index = read('src/data/index.json'), rooms = read('src/data/interiors.json')
if (!fs.existsSync(`${data}/index.json`) || process.argv.includes('--data')) {
  for (const b of Object.values(rooms.bank)) { const m = await sharp(path.join(from, b.src)).metadata(); b.width = m.width; b.height = m.height }
  save(`${data}/index.json`, index); save(`${data}/interiors.json`, rooms)
  for (const p of index) save(`${data}/${p.file}`, read('src/data/' + p.file))
}
if (process.argv.includes('--data')) process.exit(0)

const jobs = [], make = (src, file, width, how) => { if (!fs.existsSync(file)) jobs.push(async () => { fs.mkdirSync(path.dirname(file), { recursive: true }); let s = sharp(src); if (width) s = s.resize({ width, withoutEnlargement: true }); await how(s).toFile(file) }) }
const copy = (src, file) => { if (!fs.existsSync(file)) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.copyFileSync(src, file) } }
const avif = s => s.avif({ quality: 56, effort: 5 }), webp = s => s.webp({ quality: 80, effort: 5 })
// Interior pictures: the original for the gallery, a 480 px one for cards, a 160 px one for the small buttons, WebP for older browsers.
for (const f of fs.readdirSync(path.join(from, 'assets/interiors'))) {
  const src = path.join(from, 'assets/interiors', f), name = path.basename(f, path.extname(f)), to = `${out}/interiors/${name}`
  if (name === 'renovation-cover') { make(src, `${to}.avif`, 0, s => s.avif({ quality: 58, effort: 6 })); make(src, `${to}-760.avif`, 760, s => s.avif({ quality: 54, effort: 6 })); make(src, `${to}-760.webp`, 760, webp); make(src, `${to}.webp`, 0, webp); continue }
  // Four large AVIF files of the package weigh twice as much as the same picture in WebP: they are packed again, size in pixels unchanged.
  const m = f.endsWith('.avif') && await sharp(src).metadata(), heavy = m && m.width > 1000 && fs.statSync(src).size * 4 > m.width * m.height
  if (m && !heavy) copy(src, `${to}.avif`); else make(src, `${to}.avif`, 0, s => s.avif({ quality: heavy ? 60 : 62, effort: heavy ? 7 : 5 }))
  make(src, `${to}.webp`, 0, webp); make(src, `${to}-480.avif`, 480, avif); make(src, `${to}-160.webp`, 160, webp)
}
for (const d of fs.readdirSync(path.join(from, 'assets/plans'))) for (const f of fs.readdirSync(path.join(from, 'assets/plans', d))) copy(path.join(from, 'assets/plans', d, f), `${out}/plans/${d}/${f}`)
make(path.join(from, 'assets/materials/forest.webp'), `${out}/forest.webp`, 0, s => s.webp({ quality: 78, effort: 5 }))
make(path.join(from, 'assets/interiors/renovation-cover.webp'), `${out}/og.jpg`, 0, s => s.resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 82, mozjpeg: true }))
console.log(jobs.length, 'pictures to make'); let at = 0
await Promise.all([0, 1, 2, 3].map(async () => { while (at < jobs.length) await jobs[at++]() }))
