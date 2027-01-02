// What a complex consists of: variants, sheets, rooms, pictures. No DOM here, so the page templates and the browser share it.
export const types = { l: 'living', k: 'kitchen', w: 'bath', b: 'bedroom', t: 'balcony', h: 'hall', o: 'study' }
const roomKey = { living: 'aLiving', kitchen: 'aKitchen', bath: 'aBath', bedroom: 'aBedroom', balcony: 'aBalcony', hall: 'aHall', study: 'aStudy' } // ui: aLiving aKitchen aBath aBedroom aBalcony aHall aStudy
export const NOVA = 'am-079671e6d4', ALLUR = 'am-381b758ffb'
// Only these two apartments have pictures drawn from their own models. All the others show a finish idea.
export const paired = (p, i) => i === 0 && (p.id === NOVA || p.id === ALLUR)
// kit: what an extra room is for, when the drawing says so (d = dressing room of a bedroom, c = of the hall, s = storage)
const kitKey = { d: 'aDressing', c: 'aDressing', s: 'aStorage' } // ui: aDressing aStorage
export const roomName = (t, type, kit) => t(kitKey[kit] || roomKey[type])
// A missing area or bedroom count stays missing. Zero bedrooms is a real value.
export const bedsOf = v => v.totalBed ?? v.b
export const areaOf = v => v.totalArea || v.area || null
// Sizes in metres. Two drawings already come with real sizes and are not scaled.
// A sixth value of an extra room tells its use: d dressing room, s storage or laundry. v.fit is an area for scaling only.
// v.e = [room, side] names the wall with the entrance on the drawing: 0 top, 1 right, 2 bottom, 3 left.
export function scaled(p, v) {
  const sum = v.r.reduce((a, z) => a + z[3] * z[4], 0), a = v.area || v.fit, s = a && p.n !== 80 && p.n !== 68 ? Math.sqrt(a / sum) : 1
  return v.r.map(([k, x, y, w, d, kit], i) => ({ type: types[k], x: x * s, y: y * s, w: w * s, d: d * s, ...kit && { kit }, ...v.e?.[0] === i && { door: v.e[1] } }))
}
export const sheetOf = (p, v) => v.sh ? p.sheets[v.sh - 1] : { pic: p.pic, mini: p.mini, frame: p.frame, aspect: p.aspect, url: p.plan_url, page: p.page_url, pdf: p.pdf_page, floor: p.plan_scope === 'floor' }
export const paper = s => s.frame?.[0] || s.aspect
const two = n => String(n).padStart(2, '0')
export const words = (t, lang) => {
  const number = v => Number(v).toLocaleString(lang === 'en' ? 'en-US' : 'ru-RU')
  const area = v => areaOf(v) ? `${number(areaOf(v))} ${t('m2')}` : ''
  const beds = b => b ? { hy: `${b} ննջասենյակ`, ru: `${b} ${b === 1 ? 'спальня' : b > 4 ? 'спален' : 'спальни'}`, en: `${b} bedroom${b === 1 ? '' : 's'}` }[lang] : t('aNoBed')
  const place = sh => `${t('aSheet')} ${two(sh + 1)}`
  // The sheet is named only where a complex has several. bare = true leaves it out.
  const label = (p, v, bare) => { const s = sheetOf(p, v), name = v.label || (s.floor ? `${t('aZone')} ${two(v.pin)}` : ''); return [p.sheets.length && !bare ? place(v.sh) : '', s.floor && s.title && !v.label ? `[${s.title}]` : '', name, v.level ? `${t('aLevel')} ${v.level}` : ''].filter(Boolean).join(' · ') }
  return { number, area, beds, place, label, full: (p, v) => [label(p, v), area(v), beds(bedsOf(v))].filter(Boolean).join(' · '), kind: s => t(s.floor ? 'aFloorPlan' : 'aFlat') }
}
// Rooms worth a button: no slivers, and only one hall.
export const roomButtons = rs => ['living', 'kitchen', 'bedroom', 'bath', 'study', 'balcony', 'hall'].flatMap(k => { const m = rs.flatMap((r, i) => r.type === k && Math.min(r.w, r.d) > .7 ? [i] : []); return (k === 'hall' ? m.slice(0, 1) : m).map((i, j, a) => { const same = a.filter(q => rs[q].kit === rs[i].kit); return { i, type: k, kit: rs[i].kit, no: same.length > 1 ? same.indexOf(i) + 1 : 0 } }) })
// Rooms shown one after another as still frames.
export const frameRooms = v => { const a = ['l', 'k', 'b', 'w', 'o'].flatMap(k => v.r.flatMap((q, i) => q[0] === k ? [i] : [])); return a.length ? a : [0] }
