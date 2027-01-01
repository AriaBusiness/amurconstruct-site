// Which real material each geometry name gets.
import { stoneHex as stones } from '../data/houses.js'
import { THREE, mat, glassMat, waterMat, planarUV, resolve, tex } from './kit.js'

export const finishes = {
  tuff: '@stone#c49a84', tuffBlack: '@stone#46403d', tuffYellow: '@stone#dfbf88', tuffGrey: '@stone#c3c1bc', basalt: '@stone#565856', travertine: '@travertine#e2d4ba', brick: '@brick#9c4c36',
  plaster: '@plaster#f0ede4', ventilated: '@panel#8f969d', wood: '@timber#a17a55', combined: '@plaster#f0ede4'
}
export const stoneHex = { ...stones, blackTuff: '#3c3836' }
const covers = { metal: '@metalTile#', soft: '@shingles#', ceramic: '@clay#' }
export const walls = ['#f2f0eb', '#d9d1c5', '#c3cab5', '@concrete#cfc8bd', '@timber#93725a']
export const floors = ['@parquet#ab8258', '@floorboards#cdae84', '@porcelain#d9d5ce', '@marble#efece6']
export const bathLook = ['@marble#efece6', '@slate#4a4d50', '@concrete#cfc8bd']
const bareWall = { tuff: '@stone#b98a70', basalt: '@stone#6a6a68', block: '@concrete#d9d6cf', brick: '@brick#a4523a' }
const stoneNames = new Set(['ivory', 'sand', 'rose', 'apricot', 'ash', 'basalt', 'blackTuff', 'stone', 'trim', 'cladStone'])

export function houseMaterial(name, part, c, table) {
  const h = c.h, e = table[name] ?? ['999999', .8], o = h.opt || {}
  if (c.frame) return mat('#' + e[0], { rough: .7, ...(e[4] && e[4] < 1 ? { opacity: Math.max(.3, e[4]) } : {}) })
  if (name === 'view') return c.photo ? photoGlass(c.photo) : glassMat('solid')
  if (c.interior) {
    if (name === 'white') return mat('#f4f2ed', { rough: .92 })
    if (['wallPaint', 'plasterWarm', 'sageWall', 'plaster', 'woodWall'].includes(name) && part === 'apartment') return mat(walls[o.wallTone ?? 1], { rough: .93 })
    if (name === 'floorMat') return mat(floors[o.floorTone ?? 0], { rough: o.floorTone > 1 ? .4 : .62, bump: .6 })
    if (name === 'bathMat') return mat(bathLook[o.bathTone ?? 0], { rough: .3 })
    if (name === 'bareWall') return mat(bareWall[o.coreName] || bareWall.tuff, { rough: .95 })
    if (name === 'concrete') return mat('@concrete#a9a7a1', { rough: .9 })
    if (name === 'shade') return mat('#8a7d69', { rough: 1 })
    if (name === 'glass') return glassMat('clear')
  }
  if (name === 'glass') return h.id === 'custom' ? glassMat('window') : glassMat('solid')
  if (name === 'railing') return glassMat('clear')
  if (name === 'water') return waterMat()
  if (name === 'light') return mat('#ffdf9f', { emissive: '#ffc978', ei: 1.1, glow: 5 })
  if (name === 'roof') {
    const hex = (c.roofColor || '#44474a').replace('#', '')
    if (h.cover && ['hip', 'gable'].includes(h.roof) && part === 'roof') return mat(covers[h.cover] + hex, { double: true })
    return mat('#' + (c.roofColor ? hex : '3f4244'), { rough: .5, metal: .2, double: true })
  }
  if (h.id === 'custom' && name === h.stone) return mat(finishes[h.finish] || finishes.tuff, { wear: ['plaster', 'combined'].includes(h.finish) ? .1 : .3 })
  if (h.id === 'custom' && name === 'trim') return mat('@stone' + (stoneHex[h.trim] || stoneHex.ivory), { wear: .34 })
  if (c.stoneColor && name === h.stone && ['facade', 'chimney', 'canopy', 'bands'].includes(part)) return mat('@stone' + c.stoneColor, { wear: .34 })
  if (stoneNames.has(name)) return mat('@stone' + (stoneHex[name] || '#' + e[0]), { wear: .34 })
  if (e[2] === 'stone') return mat('@' + (name === 'paving' ? 'paving' : 'stone') + '#' + e[0], { wear: .2 })
  if (e[2] === 'timber') return mat('@timber#' + e[0], { rough: .62 })
  if (name === 'frame' && h.pvc) return mat('#eeede8', { rough: .4 })
  if (name === 'frame') return mat('#25282a', { rough: .42, metal: .5 })
  if (name === 'steel' && part === 'roof') return mat('#2f3335', { rough: .55, metal: .3 })
  if (name === 'steel') return mat('#4c5254', { rough: .35, metal: .75 })
  if (name === 'linen' || name === 'cushion' || name === 'oat') return mat('@fabric#' + e[0], { rough: .96 })
  return mat('#' + e[0], { rough: e[1], metal: e[3] || 0, ...(e[4] && e[4] < 1 ? { opacity: e[4] } : {}) })
}
// Catalogue windows: the project picture gives the depth of the room, the glass keeps live reflections.
function photoGlass(t) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#05070a', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .92, roughness: .04, metalness: 0, reflectivity: .6, envMapIntensity: .75 })
  m.userData.own = true
  return m
}
export function meshToGroup(g, c, table) {
  const out = new THREE.Group()
  let photo = null
  for (const s of g.groups.values()) {
    if (!s.idx.length || c.skip?.has(s.material)) continue
    if (['landscape', 'garden', 'planting'].includes(s.part) && !['paving', 'water', 'stone', 'steel', 'basalt', 'umber', 'oak', 'light', 'sand', 'ash', 'ivory'].includes(s.material)) continue
    let m = s.material === 'view' ? photo ??= houseMaterial('view', s.part, c, table) : houseMaterial(s.material, s.part, c, table)
    // Sloped gable pieces come with either winding, so walls and glass are drawn from both sides.
    m.side = THREE.DoubleSide
    const n = s.idx.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) { const j = s.idx[i]; for (let k = 0; k < 3; k++) { P[i * 3 + k] = s.pos[j * 3 + k]; N[i * 3 + k] = s.nor[j * 3 + k] } U[i * 2] = s.uv[j * 2]; U[i * 2 + 1] = s.uv[j * 2 + 1] }
    const b = new THREE.BufferGeometry()
    b.setAttribute('position', new THREE.BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.BufferAttribute(N, 3)); b.setAttribute('uv', new THREE.BufferAttribute(U, 2))
    if (s.material !== 'view') planarUV(b, sizeOf(m, s.material))
    const o = new THREE.Mesh(b, m); o.castShadow = !m.transparent; o.receiveShadow = true; o.name = s.part + '|' + s.material
    out.add(o)
  }
  return out
}
import { sets } from './kit.js'
const sizeOf = m => { if (!m.map && !m.normalMap) return 1; for (const s of Object.values(sets)) if ((s.d && m.map === tex(s.d, true)) || (!s.d && m.normalMap === tex(s.n))) return s.size; return 2.4 }
