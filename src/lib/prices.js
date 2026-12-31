// Validation of src/data/prices.json, shared by the build and the price editor.
import { houses } from '../data/houses.js'
import { fields } from '../data/options.js'

export function checkPrices(P) {
  const bad = [], amount = (v, name, min = 0) => { if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > 1e10) bad.push(`${name}: ${v}`) }
  if (!P || typeof P !== 'object') return ['not an object']
  if (typeof P.demo !== 'boolean') bad.push('demo')
  amount(P.usdRate, 'usdRate', 1)
  for (const h of houses) {
    const p = P.houses?.[h.id]
    if (!p) { bad.push('houses.' + h.id); continue }
    amount(p.turnkey, h.id + '.turnkey', 1e6); amount(p.shell, h.id + '.shell', 1e6)
    if (p.shell >= p.turnkey) bad.push(`${h.id}: shell is not cheaper than turnkey`)
  }
  const walk = (o, at) => { for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object') walk(v, at + k + '.'); else if (typeof v === 'number') amount(v, at + k, at.startsWith('perM2.') ? -1e6 : 0); else if (typeof v !== 'boolean' && k !== 'currency') bad.push(at + k) }
  walk(P, '')
  const need = [['walls', P.perM2?.walls], ['roofShape', P.perM2?.roofShape], ['roofMaterial', P.perM2?.roofMaterial], ['windows', P.perM2?.windows], ['finish', P.perM2?.finish], ['facade', P.facade], ['heating', P.heating], ['floorMat', P.interior?.floorMat], ['wallFinish', P.interior?.wallFinish], ['bathStyle', P.interior?.bathStyle], ['stairs', P.interior?.stairs], ['stairsMat', P.interior?.stairsMat], ['garage', P.garage], ['kitchenType', P.kitchenType], ['landscapeStyle', P.landscapePerM2], ['poolSize', P.pool?.size], ['poolShape', P.pool?.shape], ['fenceType', P.fencePerM], ['terrain', P.land?.terrain], ['utilities', P.land?.utilities], ['service', P.service]]
  for (const [f, o] of need) for (const q of fields.get(f).options) if (typeof o?.[q.id] !== 'number') bad.push(`${f}.${q.id}`)
  return bad
}
