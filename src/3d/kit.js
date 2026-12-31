// Shared three.js toolkit: PBR materials, primitives, model loader, static batching.
// Looks: '#hex' = plain colour, '@set' or '@set#tint' = photo texture set, optionally recoloured.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import means from './texture-means.js'

let base = '/assets/', maxAniso = 4, onAsset = () => {}
export const setup = o => { base = o.base ?? base; maxAniso = o.aniso ?? maxAniso; onAsset = o.onAsset ?? onAsset }
export const lin = hex => new THREE.Color(hex)

// size: metres covered by one repeat. d/n/r: colour, relief, roughness files.
const T = (size, d, n, r, rough = .8, x = {}) => ({ size, d, n, r, rough, ...x })
const photo = (id, size, rough = .8, x) => T(size, id + '-d', id + '-n', id + '-r', rough, x)
export const sets = {
  stone: T(2.4, 'tuff', 'tuff-n', null, .86),
  timber: T(1.5, 'walnut', 'walnut-n', null, .56),
  floorboards: photo('laminate', 2.2, .6), parquet: photo('herringbone', 1.8, .5), marble: photo('marble', 2.4, .22),
  porcelain: T(1.2, 'grid-d', 'grid-n', null, .34), slate: photo('slate', 2.2, .6), concrete: photo('concrete', 3, .8),
  plaster: T(3, null, 'plaster-n', null, .9), brick: photo('brick', 1.7, .88), panel: photo('panel', 2.7, .5),
  travertine: photo('sandstone', 2.6, .78), stonewall: photo('stonewall', 1.8, .85), gravel: photo('gravel', 1.6, .95),
  paving: photo('sandstone', 2.2, .82), drive: photo('paving', 2.4, .85), deck: photo('deck', 2, .7), wood: T(1.5, 'walnut', 'walnut-n', null, .58),
  metalTile: T(1.6, null, 'metaltile-n', null, .5, { metal: .12, bump: 1.1 }), shingles: photo('shingles', 3.4, .88), clay: T(1.8, 'clay-d', 'clay-n', null, .78, { flat: .5 }),
  sheet: photo('sheet', 1.6, .45, { metal: .4 }), poolTile: T(1.3, 'pooltile-d', 'pooltile-n', null, .2), bark: T(1.1, 'bark-d', 'bark-n', null, .95),
  fabric: T(.35, null, 'fabric-n', null, .95), turf: T(3.1, 'turf', null, null, .97)
}
const alias = {
  tuff: 'stone#c49a84', tuffBlack: 'stone#453d3a', tuffYellow: 'stone#e2c08a', basalt: 'stone#4c4d4c', stoneDark: 'stonewall#5a5753', travertine: 'travertine#e3d5bb',
  porcelain: 'porcelain#d9d5ce', microcement: 'concrete#cfc8bd', concrete: 'concrete#aaa8a2', slate: 'slate#4a4d50', poolTile: 'poolTile', marble: 'marble#efece6', marbleDark: 'marble#4b4744',
  rubber: 'gravel#b5654a', sand: 'gravel#e3cf9f', gravel: 'gravel#c9c2b4', paving: 'paving#cfc3ae', drive: 'drive#a39a8d', deck: 'timber#a48a6c', fenceWood: 'timber#6a4c35', wood: 'timber#a07b57',
  profileSheet: 'sheet#42474d', roof_metal: 'metalTile#424750', roof_soft: 'shingles#4a4c50', roof_ceramic: 'clay#b4552f', brick: 'brick#9c4c36', plaster: 'plaster#f1f1ec', ventilated: 'panel#8f969d',
  grass: 'turf', grassDry: 'turf#6f7f3a', parquet: 'parquet#b48552', laminate: 'floorboards#cdae84'
}
export function resolve(look) {
  if (look[0] !== '@') return { tint: look }
  let [id, tint] = look.slice(1).split('#')
  if (alias[id]) { const [a, t] = alias[id].split('#'); id = a; tint = tint || t }
  return { set: sets[id], id, tint: tint && '#' + tint }
}
const texes = new Map()
// Low-memory devices keep quarter-size copies of the textures.
let lite = false
function shrink(t) {
  const i = t.image
  if (!lite || !i?.width || i.width <= 512) return
  const c = document.createElement('canvas'), k = 512 / i.width; c.width = 512; c.height = Math.round(i.height * k)
  c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true
}
export function setLite(on) { lite = on; if (on) texes.forEach(shrink) }
// Until a picture arrives its surface shows the average colour: an empty texture would be black.
function stand(t, colour) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 1
  x.fillStyle = colour; x.fillRect(0, 0, 1, 1); t.image = c; t.needsUpdate = true
}
// Colours are downloaded first, relief and gloss after them.
let colours = 0
const details = []
function fetchTex(t, name, first) {
  if (!first && colours) return details.push([t, name])
  if (first) colours++
  const next = () => { if (first && !--colours) for (const d of details.splice(0)) fetchTex(...d) }
  new THREE.ImageLoader().load(`${base}tex/${name}.webp`, i => {
    t.dispose(); t.image = i; t.needsUpdate = true // the size changes, so the stand-in has to go
    shrink(t); onAsset(); next()
  }, undefined, next)
}
export function tex(name, srgb) {
  if (!name) return null
  if (texes.has(name)) return texes.get(name)
  const t = new THREE.Texture()
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  if (name !== 'forest') stand(t, srgb ? new THREE.Color(...(means[name] || [.5, .5, .5])).getStyle() : /-r$/.test(name) ? 'rgb(255,190,0)' : 'rgb(128,128,255)')
  fetchTex(t, name, srgb)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso
  texes.set(name, t)
  return t
}
const mats = new Map(), glows = new Set()
// Per-stone colour change and soft large-scale weathering, so masonry never looks like a flat print.
function masonry(m, strength) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWear;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear=(modelMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWear;
float wh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float wn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(wh(i),wh(i+vec3(1,0,0)),f.x),mix(wh(i+vec3(0,1,0)),wh(i+vec3(1,1,0)),f.x),f.y),mix(mix(wh(i+vec3(0,0,1)),wh(i+vec3(1,0,1)),f.x),mix(wh(i+vec3(0,1,1)),wh(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{float a=wn(vWear*.55)*.6+wn(vWear*1.9)*.4;float w=1.+(a-.5)*${(strength * 1.1).toFixed(3)};w*=1.-${(strength * .5).toFixed(3)}*(1.-smoothstep(.0,.75,vWear.y));diffuseColor.rgb*=w;}`)
  }
  m.customProgramCacheKey = () => 'wear' + strength
}
// Point lights stand in for light bounced around a room and for lamps with their own glowing
// shades: they light surfaces but must not leave bright dots on glass and polished stone.
{
  const chunk = THREE.ShaderChunk, a = '#pragma unroll_loop_start\n\tfor ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {', at = chunk.lights_fragment_begin.indexOf(a), end = '#pragma unroll_loop_end', to = chunk.lights_fragment_begin.indexOf(end, at)
  if (at > 0 && !chunk.lights_fragment_begin.includes('sheen0')) chunk.lights_fragment_begin = chunk.lights_fragment_begin.slice(0, at) + 'vec3 sheen0 = reflectedLight.directSpecular;\n\t' + chunk.lights_fragment_begin.slice(at, to + end.length) + '\n\treflectedLight.directSpecular = sheen0;' + chunk.lights_fragment_begin.slice(to + end.length)
}
export function mat(look, o) {
  o = o || {}
  const key = look + '|' + JSON.stringify(o)
  if (mats.has(key)) return mats.get(key)
  const { set, tint } = resolve(look)
  const c = { side: o.double ? THREE.DoubleSide : THREE.FrontSide, roughness: o.rough ?? set?.rough ?? .8, metalness: o.metal ?? set?.metal ?? 0 }
  if (o.opacity) { c.transparent = true; c.opacity = o.opacity; c.depthWrite = false }
  if (o.emissive) { c.emissive = lin(o.emissive); c.emissiveIntensity = o.ei ?? 1 }
  const m = o.clear ? new THREE.MeshPhysicalMaterial({ ...c, clearcoat: o.clear, clearcoatRoughness: .08 }) : new THREE.MeshStandardMaterial(c)
  if (set) {
    m.map = tex(set.d, true); m.normalMap = tex(set.n)
    if (set.r) { m.roughnessMap = tex(set.r); m.roughness = Math.min(1, (o.rough ?? set.rough) * 1.5) }
    const b = o.bump ?? set.bump ?? 1; m.normalScale.set(b, b)
    if (tint) { const k = lin(tint), a = set.d ? means[set.d] : [1, 1, 1]; m.color.setRGB(k.r / a[0], k.g / a[1], k.b / a[2]) }
    if (o.wear) masonry(m, o.wear)
  } else m.color.copy(lin(tint))
  if (o.mirror) m.userData.mirror = true
  if (o.glow) { m.userData.day = o.ei ?? 0; m.userData.night = o.glow; glows.add(m) }
  mats.set(key, m)
  return m
}
export function setNightMaterials(on) { for (const m of glows) m.emissiveIntensity = on ? m.userData.night : m.userData.day }

// Texture coordinates in metres: u along the surface, v up the wall or the slope.
export function planarUV(geo, size = 1) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    let tx = nz, tz = -nx, l = Math.hypot(tx, tz)
    if (l < .001 || Math.abs(ny) > .999) { uv[i * 2] = x / size; uv[i * 2 + 1] = -z / size; continue }
    tx /= l; tz /= l
    // s = n x t
    const sx = ny * tz, sy = nz * tx - nx * tz, sz = -ny * tx
    uv[i * 2] = (x * tx + z * tz) / size; uv[i * 2 + 1] = (x * sx + y * sy + z * sz) / size
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return geo
}
export function skin(geo, look) {
  const { set } = resolve(look)
  if (!geo.attributes.normal) geo.computeVertexNormals()
  return planarUV(geo, set?.size ?? 1)
}
export function mesh(geo, m, parent, shadow = true) {
  const o = new THREE.Mesh(geo, m)
  o.castShadow = shadow; o.receiveShadow = true
  parent.add(o)
  return o
}
// Box standing on y.
export function box(w, h, d, look, x = 0, y = 0, z = 0, parent, o) {
  const m = mesh(skin(new THREE.BoxGeometry(w, h, d), look), mat(look, o), parent)
  m.position.set(x, y + h / 2, z)
  return m
}
export function rbox(w, h, d, r, look, x = 0, y = 0, z = 0, parent, o) {
  const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01))
  const m = mesh(skin(g, look), mat(look, o), parent)
  m.position.set(x, y + h / 2, z)
  return m
}
export function cyl(r, h, look, x, y, z, parent, o, seg = 20, r2 = r) {
  const m = mesh(skin(new THREE.CylinderGeometry(r2, r, h, seg), look), mat(look, o), parent)
  m.position.set(x, y + h / 2, z)
  return m
}
export function ball(r, look, x, y, z, parent, o, det = 2) {
  const m = mesh(new THREE.IcosahedronGeometry(r, det + 1), mat(look, o), parent)
  m.position.set(x, y, z)
  return m
}
export function tris(points) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3))
  g.computeVertexNormals()
  return g
}
export function instBoxes(items, w, h, d, look, parent, o) {
  for (const [x, y, z, r] of items) { const b = box(w, h, d, look, x, y, z, parent, o); if (r) b.rotation.y = r }
}
export function waterMat(tint = '#2f8fa6', opacity = .74) {
  const key = 'water' + tint + opacity
  if (mats.has(key)) return mats.get(key)
  const n = tex('water-n')
  const m = new THREE.MeshPhysicalMaterial({ color: lin(tint), roughness: .06, metalness: 0, ior: 1.33, transparent: true, opacity, normalMap: n, normalScale: new THREE.Vector2(.32, .32), envMapIntensity: 1.3 })
  m.userData.water = true
  mats.set(key, m)
  return m
}
// Glass seen from outside: clear in the middle, mirror-like at a flat angle.
export function glassMat(kind = 'window') {
  const key = 'glass-' + kind
  if (mats.has(key)) return mats.get(key)
  const p = { window: ['#141c1f', .5], clear: ['#dfeceb', .1], car: ['#0c1114', .92], solid: ['#1b2529', .86] }[kind]
  const m = new THREE.MeshPhysicalMaterial({ color: lin(p[0]), roughness: .035, metalness: 0, transparent: true, opacity: p[1], envMapIntensity: 1.5, reflectivity: .75, specularIntensity: kind === 'clear' ? .35 : 1, side: THREE.DoubleSide, depthWrite: false })
  mats.set(key, m)
  return m
}
const models = new Map()
export function loadModel(id) {
  if (!models.has(id)) {
    const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder)
    models.set(id, l.loadAsync(`${base}models/${id}.glb`).then(g => {
      g.scene.updateMatrixWorld(true)
      const parts = []
      g.scene.traverse(o => {
        if (!o.isMesh) return
        o.material.side = o.material.alphaTest || o.material.transparent ? THREE.DoubleSide : o.material.side
        if (o.material.transparent) { o.material.transparent = false; o.material.alphaTest = .4 }
        if (id === 'stone_01') o.material.color.setRGB(.62, .98, 1.25)
        if (/shrub|grass/.test(id)) { o.material.color.setScalar(id[0] === 'g' ? 1.7 : 1.35); o.material.envMapIntensity = 1.5; o.material.roughness = .9; o.material.metalness = 0 }
        parts.push({ geometry: o.geometry, material: o.material, matrix: o.matrixWorld.clone() })
      })
      return parts
    }).catch(() => null))
  }
  return models.get(id)
}
// Many copies of one model with a single draw call per material.
export async function scatter(id, items, parent, alive = () => true) {
  const parts = await loadModel(id)
  if (!parts || !alive() || !items.length) return
  const q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), m = new THREE.Matrix4(), f = new THREE.Matrix4()
  for (const part of parts) {
    const im = new THREE.InstancedMesh(part.geometry, part.material, items.length)
    items.forEach((it, i) => {
      const k = it.s ?? 1
      m.compose(p.set(it.x, it.y ?? 0, it.z), q.setFromEuler(e.set(0, it.ry ?? 0, 0)), s.set(k * (it.sx ?? 1), k * (it.sy ?? 1), k * (it.sx ?? 1)))
      im.setMatrixAt(i, f.multiplyMatrices(m, part.matrix))
    })
    im.castShadow = im.receiveShadow = true; im.userData.shared = true; im.userData.plant = /shrub|grass|plant/.test(id)
    im.computeBoundingSphere()
    parent.add(im)
  }
  onAsset()
}
// Files that hold several plants side by side: every item gets one of them, scaled to item.h metres.
export async function scatterKinds(id, items, parent, alive = () => true) {
  const parts = await loadModel(id)
  if (!parts || !alive() || !items.length) return
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), up = new THREE.Vector3(), f = new THREE.Matrix4()
  parts.forEach((part, n) => {
    const own = items.filter((_, i) => i % parts.length === n)
    if (!own.length) return
    part.geometry.computeBoundingBox()
    const b = part.geometry.boundingBox.clone().applyMatrix4(part.matrix), c = b.getCenter(new THREE.Vector3()), tall = b.max.y - b.min.y
    const base = new THREE.Matrix4().makeTranslation(-c.x, -b.min.y, -c.z).multiply(part.matrix)
    const im = new THREE.InstancedMesh(part.geometry, part.material, own.length)
    own.forEach((it, i) => { const k = it.h / tall; im.setMatrixAt(i, f.multiplyMatrices(m.compose(new THREE.Vector3(it.x, it.y ?? 0, it.z), q.setFromEuler(e.set(0, it.ry ?? 0, 0)), up.set(k * (it.sx ?? 1), k, k * (it.sx ?? 1))), base)) })
    im.castShadow = im.receiveShadow = true; im.userData.shared = true; im.computeBoundingSphere(); parent.add(im)
  })
  onAsset()
}
// Merge everything static into one mesh per material.
export function bake(group) {
  group.updateMatrixWorld(true)
  const inv = group.matrixWorld.clone().invert(), bins = new Map(), drop = []
  group.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.keep) return
    const key = o.material.uuid + o.castShadow
    if (!bins.has(key)) bins.set(key, { m: o.material, cast: o.castShadow, list: [] })
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k)
    if (!g.attributes.uv) planarUV(g)
    const mw = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)
    g.applyMatrix4(mw)
    if (mw.determinant() < 0) for (const a of Object.values(g.attributes)) { const n = a.itemSize; for (let i = 0; i < a.count; i += 3) for (let k = 0; k < n; k++) { const t = a.array[(i + 1) * n + k]; a.array[(i + 1) * n + k] = a.array[(i + 2) * n + k]; a.array[(i + 2) * n + k] = t } }
    bins.get(key).list.push(g); drop.push(o)
  })
  for (const o of drop) { o.removeFromParent(); o.geometry.dispose() }
  for (const b of bins.values()) { const g = mergeGeometries(b.list, false); b.list.forEach(x => x.dispose()); const o = mesh(g, b.m, group, b.cast); o.renderOrder = b.m.transparent ? 2 : 0 }
  return group
}
export function free(group) {
  group.traverse(o => { if (o.isMesh && !o.userData.shared) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose() })
  group.removeFromParent()
}
export function dropAll() {
  for (const t of texes.values()) t.dispose(); for (const m of mats.values()) m.dispose()
  texes.clear(); mats.clear(); glows.clear(); models.clear()
}
export function rng(seed) { let s = seed; return () => (s = s * 16807 % 2147483647, (s - 1) / 2147483646) }
export { THREE }
