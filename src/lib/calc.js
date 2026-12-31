// Price estimate of a personal design. All rates live in src/data/prices.json.
import { steps } from '../data/options.js'
import { hasBasement, isPitched } from './state.js'

export const FACADE_K = { 1: 1, mansard: .9, 2: .8 }
export function visibleFields(s) {
  const v = new Set()
  for (const st of steps) if (!st.showIf || st.showIf(s)) for (const f of st.fields) if (!f.showIf || f.showIf(s)) v.add(f.id)
  return v
}
// -> { total, lines: [{ key, group, amount }] }
export function estimate(state, P, service = state.service) {
  const s = { ...state, service }, on = visibleFields(s), renovation = service === 'renovation', shell = service === 'shell'
  const area = Math.max(30, +s.area || 0), foot = renovation ? area : s.width * s.depth, plot = +s.plotArea || 0, garden = Math.max(0, plot - foot - 80), lines = []
  const add = (key, group, amount) => { if (amount) lines.push({ key, group, amount: Math.round(amount / 1000) * 1000 }) }
  const base = area * P.service[service]
  add('base', 'house', base)
  if (!renovation) {
    add('walls', 'house', area * P.perM2.walls[s.walls]); add('roofShape', 'house', area * P.perM2.roofShape[s.roofShape])
    if (isPitched(s)) add('roofMaterial', 'house', area * P.perM2.roofMaterial[s.roofMaterial])
    add('facade', 'house', area * FACADE_K[s.floors] * P.facade[s.facade])
    if (hasBasement(s)) add('basement', 'house', foot * P.rooms.basementPerM2)
    if (s.chimney) add('chimney', 'house', P.details.chimney); if (s.slats) add('slats', 'house', P.details.slats)
  }
  add('windows', 'house', area * P.perM2.windows[s.windows])
  if (s.cellar) add('cellar', 'house', P.rooms.cellar)
  if (s.bathrooms > 1) add('bathrooms', 'house', (s.bathrooms - 1) * P.rooms.extraBathroom * (shell ? .35 : 1))
  if (!shell) {
    if (s.techRoom) add('techRoom', 'systems', P.rooms.techRoom); if (s.laundry) add('laundry', 'systems', P.rooms.laundry)
    for (const h of s.heating) add('heating:' + h, 'systems', h === 'floor' ? area * P.heating.floor : P.heating[h])
    if (s.ac) add('ac', 'systems', (s.bedrooms + 1) * P.systems.acPerRoom); if (s.vent) add('vent', 'systems', area * P.systems.ventPerM2)
    // The kitchen set is furniture: its style is shown in 3D but not priced.
    add('finish', 'interior', area * P.perM2.finish[s.finish]); add('floorMat', 'interior', area * P.interior.floorMat[s.floorMat]); add('wallFinish', 'interior', area * P.interior.wallFinish[s.wallFinish])
    add('bathStyle', 'interior', s.bathrooms * P.interior.bathStyle[s.bathStyle])
    if (on.has('stairs')) add('stairs', 'interior', P.interior.stairs[s.stairs] * P.interior.stairsMat[s.stairsMat])
  }
  if (!renovation) {
    add('land:prep', 'plot', plot * P.land.prepPerM2); add('land:terrain', 'plot', base * P.land.terrain[s.terrain]); add('land:utilities', 'plot', P.land.utilities[s.utilities])
  }
  add('garage', 'plot', P.garage[s.garage])
  if (s.kitchen) add('kitchen', 'plot', P.kitchenType[s.kitchenType])
  if (s.gazebo) add('gazebo', 'plot', P.gazebo); if (s.sauna) add('sauna', 'plot', P.sauna); if (s.terrace) add('terrace', 'plot', P.details.terrace)
  if (s.kids) add('kids', 'plot', P.kids.surface + ['kidsPlayset', 'kidsSandbox', 'kidsTrampoline', 'kidsHouse'].reduce((a, k) => a + (s[k] ? P.kids[k] : 0), 0))
  if (s.landscape) add('landscape', 'garden', garden * P.landscapePerM2[s.landscapeStyle])
  if (s.pool) {
    const indoor = s.poolPlace === 'indoor'
    add('pool', 'garden', P.pool.size[s.poolSize] * (indoor ? 1.15 : 1) + P.pool.shape[s.poolShape] + ['poolLight', 'poolHeat', 'poolCover'].reduce((a, k) => a + (s[k] ? P.pool[k] : 0), 0))
    if (indoor) add('poolIndoor', 'garden', P.rooms.poolIndoor)
  }
  if (s.water) add('water', 'garden', ['fountain', 'pond', 'waterfall'].reduce((a, k) => a + (s[k] ? P.water[k] : 0), 0))
  if (s.fence) add('fence', 'garden', 4 * Math.sqrt(plot) * P.fencePerM[s.fenceType])
  if (s.lighting) add('lighting', 'garden', ['lightPath', 'lightFacade', 'lightTrees', 'lightGarland'].reduce((a, k) => a + (s[k] ? P.lights[k] : 0), 0))
  if (s.irrigation) add('irrigation', 'garden', garden * P.irrigationPerM2)
  for (const k of ['solar', 'smart', 'cctv', 'alarm', 'ev']) if (s[k]) add(k, 'tech', P.systems[k])
  return { total: Math.round(lines.reduce((a, l) => a + l.amount, 0) / 10000) * 10000, lines }
}
// Annuity: monthly payment for a price, down payment %, years and yearly rate %.
export function mortgage(price, downPct, years, ratePct) {
  const loan = Math.max(0, price * (1 - downPct / 100)), n = years * 12, r = ratePct / 1200
  const monthly = r > 0 ? loan * r / (1 - (1 + r) ** -n) : loan / n
  return { loan, monthly, total: monthly * n, over: monthly * n - loan, down: price - loan }
}
