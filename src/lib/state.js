// Designer state: validation, migration of designs saved by the previous configurator,
// size limits and the translation into house geometry.
import { scheme, levelAreas } from '#geometry'
import { defaults, fields, qualityPresets, wallToFacade, roofHex } from '../data/options.js'
import { houses } from '../data/houses.js'

export const formOf = { 1: 'single', mansard: 'attic', 2: 'double' }
export const floorsOf = { single: '1', attic: 'mansard', double: '2' }
export const roofOf = { hip: 'hip', gable: 'gable', flat: 'flat', flatUsable: 'deck' }
export const isPitched = s => s.roofShape === 'hip' || s.roofShape === 'gable'
export const hasBasement = s => !!(s.basement || s.cellar || s.garage === 'under' || (s.pool && s.poolPlace === 'indoor'))
const has = (k, list) => list.includes(k)
const limit = { width: [6, 34], depth: [6, 22], area: [30, 1500] }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const half = v => Math.round(v * 2) / 2

export function sizes(s) { return levelAreas({ id: 'custom', width: s.width, depth: s.depth, form: formOf[s.floors] }) }
export const houseArea = s => Math.round(sizes(s).reduce((a, b) => a + b, 0))
export const minBedroom = 2.2

// The house described by the state, in the terms of the geometry module.
export function toHouse(s) {
  return {
    id: 'custom', width: s.width, depth: s.depth, form: formOf[s.floors], roof: roofOf[s.roofShape], stone: 'stoneWall', trim: s.trim, finish: s.facade, cover: s.roofMaterial, windows: s.windows,
    pano: s.windows === 'panoramic', pvc: s.windows === 'pvc', terrace: !!s.terrace, slats: !!s.slats, chimney: !!s.chimney || has('fireplace', s.heating),
    opt: {
      beds: s.bedrooms, baths: s.bathrooms, cellar: hasBasement(s), wine: !!s.cellar, utility: !!s.techRoom, laundry: !!s.laundry, reverse: !!s.reverse,
      stairShape: ['straight', 'lshape', 'spiral'].indexOf(s.stairs), stairMat: ['wood', 'concreteWood', 'metalGlass'].indexOf(s.stairsMat),
      garage: ['none', 'carport', 'g1', 'g2', 'g3', 'under'].indexOf(s.garage), poolIndoor: !!(s.pool && s.poolPlace === 'indoor'),
      floorTone: ['parquet', 'laminate', 'porcelain', 'marble'].indexOf(s.floorMat), wallTone: ['paintWhite', 'paintGreige', 'paintSage', 'microcement', 'woodPanel'].indexOf(s.wallFinish),
      kitchenTone: ['light', 'dark', 'oak'].indexOf(s.kitchenStyle), bathTone: ['marble', 'slate', 'woodConcrete'].indexOf(s.bathStyle),
      finishLevel: ['standard', 'comfort', 'premium'].indexOf(s.finish), coreName: s.walls, fire: has('fireplace', s.heating)
    }
  }
}
export const roofColor = s => isPitched(s) ? roofHex[s.roofColor] : null
export const levelsOf = s => [...(hasBasement(s) ? [-1] : []), 0, ...(s.floors === '1' ? [] : [1])]

function roomsFit(s) {
  const h = toHouse(s)
  for (const n of levelsOf(s)) for (const q of scheme(h, n).rooms) if (q.code === 'b' && Math.min(q.w, q.d) < minBedroom || q.code === 'h' && q.w < 1.2 || q.code === 'l' && q.w < 2.6) return false
  return true
}
// How many bedrooms and bathrooms this size really holds.
export function roomLimits(s) {
  let beds = 1, baths = 1
  for (let n = 2; n <= 8; n++) if (roomsFit({ ...s, bedrooms: n })) beds = n
  for (let n = 2; n <= 6; n++) if (roomsFit({ ...s, bathrooms: n, bedrooms: Math.min(s.bedrooms, beds) })) baths = n
  return { beds, baths }
}
// Keeps the proportions and finds the outline that gives the requested floor area.
export function setArea(s, area) {
  area = clamp(+area || 0, ...limit.area)
  const ratio = clamp(s.width / s.depth, .7, 2.4), k = { 1: 1, mansard: 1.64, 2: 2 }[s.floors]
  let best = null
  const w0 = Math.sqrt(area / k * ratio)
  for (let w = half(w0) - 3; w <= half(w0) + 3; w += .5) for (let d = half(w0 / ratio) - 3; d <= half(w0 / ratio) + 3; d += .5) {
    if (w < limit.width[0] || w > limit.width[1] || d < limit.depth[0] || d > limit.depth[1]) continue
    const e = Math.abs(w * d * k - area) + Math.abs(w / d - ratio) * area * .03
    if (!best || e < best.e) best = { e, w, d }
  }
  s.width = best ? best.w : clamp(half(w0), ...limit.width); s.depth = best ? best.d : clamp(half(w0 / ratio), ...limit.depth)
  return s
}
// Applies one change together with everything that follows from it. Returns the names of the
// other fields that had to be adjusted.
export function change(s, key, value) {
  const before = { ...s }
  if (key === 'quality') Object.assign(s, qualityPresets[value], { quality: value, facadeTouched: false })
  else if (key === 'area' && s.service !== 'renovation') setArea(s, value)
  else s[key] = value
  if (key === 'facade') s.facadeTouched = true
  if (key === 'walls' && !s.facadeTouched) s.facade = wallToFacade[value]
  if (key === 'roofMaterial' && value === 'ceramic' && s.roofColor === 'graphite') s.roofColor = 'terracotta'
  normalise(s)
  return Object.keys(s).filter(k => k !== key && JSON.stringify(s[k]) !== JSON.stringify(before[k]))
}
export function normalise(s) {
  // The loft needs a pitched roof with a real gable.
  if (s.floors === 'mansard') s.roofShape = 'gable'
  if (!Array.isArray(s.heating)) s.heating = ['gas']
  if (s.service !== 'renovation') s.area = houseArea(s)
  const m = roomLimits(s)
  s.bedrooms = clamp(s.bedrooms, 1, m.beds); s.bathrooms = clamp(s.bathrooms, 1, m.baths)
  return s
}
export function sanitize(o) {
  const s = structuredClone(defaults)
  if (o && typeof o === 'object') for (const [k, d] of Object.entries(defaults)) {
    const v = o[k], f = fields.get(k)
    if (v == null) continue
    if (k === 'base') { if (v === 'custom' || houses.some(h => h.id === v)) s.base = v } else if (typeof d === 'boolean') s[k] = v === true
    else if (typeof d === 'number') { if (Number.isFinite(+v)) s[k] = clamp(+v, f.min, f.max) } else if (Array.isArray(d)) { if (Array.isArray(v)) s[k] = f.options.map(q => q.id).filter(q => v.includes(q)) } else if (f?.options?.some(q => q.id === v)) s[k] = v
  }
  s.width = half(s.width); s.depth = half(s.depth); s.bedrooms = Math.round(s.bedrooms); s.bathrooms = Math.round(s.bathrooms)
  return normalise(s)
}
// Designs saved by the previous configurator ("sah.cfg.v1") knew only the total area.
export function migrate(old) {
  const o = old?.state || old
  if (!o || typeof o !== 'object') return null
  const s = sanitize({ ...o, base: 'custom', service: o.service || 'turnkey' })
  if (o.area && s.service !== 'renovation') { const p = houses.find(h => h.id === o.project); if (p) { s.width = half(p.width); s.depth = half(p.depth) } setArea(s, +o.area) } else if (o.area) s.area = +o.area
  return normalise(s)
}
// A catalogue house as the starting point of a personal design.
const lookOf = { ivory: ['travertine', 'ivory'], sand: ['tuffYellow', 'ivory'], rose: ['tuff', 'ivory'], apricot: ['tuffYellow', 'sand'], ash: ['basalt', 'ash'], basalt: ['tuffBlack', 'ash'] }
export function fromHouse(h) {
  const premium = h.tier === 'premium', [facade, trim] = lookOf[h.stone] || ['tuff', 'ivory']
  const s = structuredClone(defaults)
  Object.assign(s, premium ? qualityPresets.premium : qualityPresets.standard, {
    base: h.id, quality: premium ? 'premium' : 'standard', width: half(h.width), depth: half(h.depth), floors: floorsOf[h.form], roofShape: h.roof, bedrooms: h.beds, bathrooms: h.baths,
    facade, facadeTouched: true, trim, roofMaterial: 'metal', roofColor: 'graphite', windows: premium ? 'panoramic' : 'alu', terrace: premium || h.id === 'h084', chimney: ['h119', 'h142', 'h320', 'h255', 'h214', 'h268'].includes(h.id), slats: ['h096', 'h154', 'h204', 'h268'].includes(h.id),
    walls: h.stone === 'basalt' ? 'basalt' : 'tuff'
  })
  return setAreaTo(s, h.area)
}
const setAreaTo = (s, area) => { normalise(s); if (Math.abs(s.area - area) > area * .12) setArea(s, area); return normalise(s) }
