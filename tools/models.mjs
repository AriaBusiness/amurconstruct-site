// One-off asset step: raw glTF (raw/ph/models) -> small .glb files in public/assets/models.
// Needs ffmpeg in PATH. Run: node tools/models.mjs [name...]
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'
import { dedup, weld, simplify, prune, meshopt, unpartition } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'

// name: [target triangles, texture size, keep only node index (optional)]
const list = {
  shrub_01: [9000, 512], shrub_03: [6000, 512], grass_medium_01: [7000, 512], stone_01: [2500, 512],
  potted_plant_01: [14000, 512], potted_plant_02: [12000, 512], sofa_02: [6000, 512], modern_arm_chair_01: [6000, 512],
  modern_coffee_table_01: [4000, 512], modern_ceiling_lamp_01: [4000, 512], outdoor_table_chair_set_01: [12000, 512],
  planter_box_01: [6000, 512], security_camera_01: [3000, 256], exterior_aircon_unit: [5000, 512], stone_fire_pit: [3000, 512]
}
const only = process.argv.slice(2)
const src = 'raw/ph/models', out = 'public/assets/models', tmp = '.cache/models'
fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(tmp, { recursive: true })
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })

function webp(file, bytes, size, q) {
  const a = path.join(tmp, file + '.in'), b = path.join(tmp, file + '.webp')
  fs.writeFileSync(a, bytes)
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', a, '-vf', `scale=${size}:${size}`, '-c:v', 'libwebp', '-quality', String(q), b])
  if (r.status) throw Error(String(r.stderr))
  return fs.readFileSync(b)
}
const tris = doc => doc.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((s, p) => s + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0)

for (const [name, [target, size]] of Object.entries(list)) {
  if (only.length && !only.includes(name)) continue
  const doc = await io.read(`${src}/${name}/${name}.gltf`)
  const before = tris(doc)
  await doc.transform(dedup(), weld())
  const ratio = Math.min(1, target / tris(doc))
  if (ratio < 1) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.02, lockBorder: false }))
  doc.createExtension(EXTTextureWebP).setRequired(true)
  let i = 0
  for (const t of doc.getRoot().listTextures()) {
    const nor = /nor/i.test(t.getURI() || t.getName())
    t.setImage(webp(name + i++, t.getImage(), size, nor ? 82 : 78)).setMimeType('image/webp')
  }
  await doc.transform(prune(), unpartition(), meshopt({ encoder: MeshoptEncoder, level: 'high' }))
  await io.write(`${out}/${name}.glb`, doc)
  console.log(name, Math.round(before), '->', Math.round(tris(doc)), (fs.statSync(`${out}/${name}.glb`).size / 1024).toFixed(0) + ' KB')
}
