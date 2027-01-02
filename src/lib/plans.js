// Floor sketches as SVG and front/side elevations as pixels. Everything is drawn from the same
// room schedule and geometry as the 3D model, so sketch, model and room list cannot disagree.
import { scheme as layout, house, levelAreas, initialSurvey, link09, courtPoint, courtAngle, floorRise, sideWindows } from '#geometry'
import { num } from './i18n.js'

const T = (hy, ru, en) => ({ hy, ru, en })
export const roomNames = {
  a: T('Ավտոտնակ', 'Гараж', 'Garage'), l: T('Հյուրասենյակ', 'Гостиная', 'Living room'), b: T('Ննջասենյակ', 'Спальня', 'Bedroom'), k: T('Խոհանոց', 'Кухня', 'Kitchen'), h: T('Սանհանգույց', 'Санузел', 'Bathroom'),
  s: T('Աստիճաններ', 'Лестница', 'Stairs'), o: T('Աշխատասենյակ', 'Кабинет', 'Study'), e: T('Նախասրահ', 'Прихожая', 'Entrance'), w: T('Լվացքատուն', 'Постирочная', 'Laundry'), v: T('Միջանցք', 'Холл', 'Hallway'),
  c: T('Գինու մառան', 'Винный погреб', 'Wine cellar'), t: T('Կաթսայատուն', 'Котельная', 'Boiler room'), g: T('Պահեստ', 'Кладовая', 'Storage'), p: T('Լողավազան', 'Бассейн', 'Pool hall')
}
const W = {
  basement: T('Նկուղ', 'Подвал', 'Basement'), f1: T('1-ին հարկ', '1 этаж', 'Ground floor'), f2: T('2-րդ հարկ', '2 этаж', 'Upper floor'), loft: T('Մանսարդ', 'Мансарда', 'Loft'),
  m: T('մ', 'м', 'm'), m2: T('մ²', 'м²', 'm²'), pending: T('Մակերեսը ճշտվում է', 'Площадь уточняется', 'Area to be confirmed'), void: T('Երկլույս', 'Второй свет', 'Open to below'),
  below: T('Ստորին տանիք', 'Крыша ниже', 'Roof below'),
  outline: T('Շրջված թևի եզրագիծ', 'Контур повёрнутого крыла', 'Outline of the angled wing')
}
export const levelName = (h, n, lang) => (n < 0 ? W.basement : n === 0 ? W.f1 : h.form === 'attic' ? W.loft : W.f2)[lang]
export const roomTitle = (q, lang) => roomNames[q.code][lang] + ('bh'.includes(q.code) ? ' ' + q.num : '')
export const levels = h => [...(h.opt?.cellar ? [-1] : []), ...levelAreas(h).map((_, n) => n)]
// Layout of one storey. Bedrooms and bathrooms are numbered through the whole house: the upper floor
// goes on from the ground floor, so the last number equals the number of such rooms.
export function scheme(h, level = 0) {
  const q = layout(h, level); if (level < 1) return q
  const below = {}; for (let n = 0; n < level; n++) for (const r of layout(h, n).rooms) below[r.code] = (below[r.code] || 0) + 1
  return { ...q, rooms: q.rooms.map(r => ({ ...r, num: r.num + (below[r.code] || 0) })) }
}
const two = n => String(n).padStart(2, '0')

// o: { pending: area is not published, active: room index, title: visible heading }
export function floorSVG(h, level, lang, o = {}) {
  const q = scheme(h, level), f = v => num(v, lang), m2 = W.m2[lang], ring = q.outline || [[0, 0], [q.w, 0], [q.w, q.d], [0, q.d]]
  // Extent of the outer walls. Most floors are a rectangle, a turned wing reaches further.
  const [x0, x1, z0, z1] = [0, 1].flatMap(i => [Math.min(...ring.map(p => p[i])), Math.max(...ring.map(p => p[i]))]), VW = 900, tall = (z1 - z0) / (x1 - x0) > .8 ? 180 : 0, VH = 590 + tall
  const k = Math.min(770 / (x1 - x0), (440 + tall) / (z1 - z0)), u = (x1 - x0) * k, v = (z1 - z0) * k, l = (VW - u) / 2 + 12 - x0 * k, t = 84 + (440 + tall - v) / 2 - z0 * k
  const text = (x, y, s, size = 14, extra = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size}" ${extra}>${s}</text>`
  const rect = (x, y, w, d, c) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${d.toFixed(1)}" class="${c}"/>`
  const path = (d, c, s) => `<path d="${d}" class="${c}"${s ? ` stroke-width="${s}"` : ''}/>`
  const outline = ring.map(([x, z]) => `${(l + x * k).toFixed(1)},${(t + z * k).toFixed(1)}`).join(' ')
  let out = '', gaps = '', doors = ''
  for (const r of q.rooms) {
    const x = l + r.x * k, y = t + r.z * k, w = r.w * k, d = r.d * k, turn = r.turn, cx = turn ? l + (turn.cx - q.left) * k : x + w / 2, cy = turn ? t + turn.cz * k : y + d / 2, front = r.row === 1, edge = front ? y + d : y, door = front ? y : y + d, c = r.code, name = roomTitle(r, lang)
    let s = r.poly ? `<polygon points="${r.poly.map(([a, b]) => `${(l + a * k).toFixed(1)},${(t + b * k).toFixed(1)}`).join(' ')}" class="pr pr-${c}"/>` : rect(x, y, w, d, 'pr pr-' + c)
    const wallY = (dep, gap = 5) => front ? y + d - gap - dep : y + gap
    if (c === 'b') {
      const bw = Math.min(w * .62, k * 1.65), bd = Math.min(d * .66, k * 2.1), by = wallY(bd, 7)
      s += rect(cx - bw / 2, by, bw, bd, 'pf')
      for (const a of [-1, 1]) s += rect(cx + a * bw * .24 - bw * .19, front ? by + bd * .76 : by + 5, bw * .38, bd * .17, 'pf')
      s += path(`M${cx - bw / 2} ${front ? by + bd * .5 : by + bd * .5}h${bw}`, 'pl')
    } else if ('kwt'.includes(c)) {
      const a = Math.min(d * .22, k * .6)
      s += rect(x + 5, wallY(a), w - 10, a, 'pf'); if (c === 'k' && d > 60) { const n = Math.min(.62 * k, w * .2); s += rect(x + 5, front ? y + d * .4 : y + 5 + a, n, d * .6 - a - 5, 'pf') }
      if (c === 'k' && w > 2.9 * k && d > 2.7 * k) { s += rect(cx - k * .1, cy - k * .32, k * 1.5, k * .8, 'pf'); for (const i of [0, 1, 2]) for (const a2 of [-1, 1]) s += rect(cx + k * (.06 + i * .46), cy + (a2 < 0 ? -k * .66 : k * .54), k * .3, k * .26, 'pf') }
      if (c === 'w') for (const i of [0, 1]) s += `<circle cx="${x + 5 + a * (.55 + i)}" cy="${wallY(a) + a / 2}" r="${a * .33}" class="pf"/>`
    } else if (c === 'a') {
      s += rect(cx - 2.25 * k, cy - .9 * k, 4.5 * k, 1.8 * k, 'pf') + rect(cx - .9 * k, cy - .72 * k, 1.9 * k, 1.44 * k, 'pf')
    } else if (c === 'p') {
      const pl = Math.min(8 * k, w - 2 * k), pw = Math.min(4 * k, d - 1.8 * k); s += rect(cx - pl / 2, cy - pw / 2, pl, pw, 'pwater')
    } else if (c === 's') {
      const a = q.stair
      if (a) {
        const end = y + d - .02 * k, b0 = end - a.run * k
        for (let j = 0; j < a.n; j++) s += path(`M${x + 3} ${(end - j * a.tread * k).toFixed(1)}h${(w - 6).toFixed(1)}`, 'pl')
        s += path(`M${cx} ${b0}V${end}`, 'ps')
      } else if (q.customShaft) {
        const shape = h.opt.stairShape, base = y + d, run = Math.min(2.4, r.d - 1.09) * k
        if (shape === 2) { const rr = 1.07 * k, yy = base - 1.15 * k; s += `<circle cx="${cx}" cy="${yy}" r="${rr}" class="pl"/>`; for (let i = 0; i < 18; i++) s += path(`M${cx} ${yy}l${(Math.sin(i * Math.PI / 9) * rr).toFixed(1)} ${(Math.cos(i * Math.PI / 9) * rr).toFixed(1)}`, 'pl') } else {
          const top = base - run
          for (let j = 0; j <= 8; j++) {
            s += path(`M${x + .115 * k} ${base - run * j / 8}h${.99 * k}`, 'pl')
            s += shape === 1 ? path(`M${x + 1.105 * k + (w - 2.21 * k) * j / 8} ${top}v${-.96 * k}`, 'pl') : path(`M${x + w - 1.105 * k} ${top + run * j / 8}h${.99 * k}`, 'pl')
          }
          s += path(`M${x + .61 * k} ${base - 2}V${top - .48 * k}H${x + w - .61 * k}V${base - 3}l-3 -5m3 5 3 -5`, 'ps')
        }
      } else for (let j = 1; j < 12; j++) s += path(`M${x + 7} ${y + d * j / 12}h${w - 14}`, 'pl')
    } else if (turn) {
      // Furniture of the turned wing, drawn along its own walls: the glass is at the lower edge.
      const tw = turn.w * k, td = turn.d * k, [gx, gw] = turn.glass
      let g = rect(-tw / 2 + 8, -k, k * .45, 2 * k, 'pf') + rect(-tw / 2 + 2.7 * k, -1.15 * k, .9 * k, 2.3 * k, 'pf') + rect(-tw / 2 + 1.55 * k, -.5 * k, .6 * k, k, 'pf') + rect(tw * .12, .2 * k, 1.9 * k, .9 * k, 'pf')
      for (const i of [0, 1, 2]) for (const a2 of [0, 1]) g += rect(tw * .12 + k * (.14 + i * .6), a2 ? 1.17 * k : -.17 * k, k * .4, k * .3, 'pf')
      const win = (gx - gw / 2) * k
      s += `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${(-turn.angle * 180 / Math.PI).toFixed(2)})">${g}</g>`
      gaps += `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${(-turn.angle * 180 / Math.PI).toFixed(2)})">${path(`M${win.toFixed(1)} ${(td / 2).toFixed(1)}h${(gw * k).toFixed(1)}`, 'pwin0') + path(`M${win.toFixed(1)} ${(td / 2).toFixed(1)}h${(gw * k).toFixed(1)}`, 'pwin')}</g>`
    } else if (c === 'l') {
      const sw = Math.min(w * .5, 2.5 * k), sd = Math.min(.9 * k, d * .24)
      s += rect(x + 8, cy - sw * .42, sd, Math.min(sw, d * .7), 'pf') + rect(x + 18 + sd, cy - .5 * k * .6, k * .62, k, 'pf')
      if (w > 5.6 * k) { s += rect(x + w * .66, cy - k * .45, k * 1.8, k * .9, 'pf'); for (const i of [0, 1, 2]) for (const a2 of [-1, 1]) s += rect(x + w * .66 + k * (.12 + i * .56), a2 < 0 ? cy - k * .82 : cy + k * .52, k * .4, k * .3, 'pf') }
    } else if (c === 'o') s += rect(x + 7, wallY(k * .7, 8), Math.min(k * 1.6, w * .6), Math.min(k * .7, d * .25), 'pf') + rect(x + w - 7 - k * .32, y + d * .3, k * .32, d * .45, 'pf')
    else if (c === 'h') s += rect(x + 5, wallY(Math.min(d * .28, k * .8)), Math.min(w - 10, k * 1.7), Math.min(d * .28, k * .8), 'pf') + rect(x + w - 5 - k * .45, cy - k * .3, k * .45, k * .62, 'pf') + `<ellipse cx="${x + 5 + k * .3}" cy="${front ? cy - k * .3 : cy + k * .3}" rx="${k * .27}" ry="${k * .19}" class="pf"/>`
    else if (c === 'c') for (let j = 0; j < 3; j++) s += rect(x + 6 + j * (w - 12) / 3, wallY(k * .35), (w - 18) / 3, k * .35, 'pf')
    else if (c === 'g') s += rect(x + 5, y + 8, k * .42, d - 16, 'pf') + rect(x + w - 5 - k * .42, y + 8, k * .42, d - 16, 'pf')
    if (r.row !== 2) {
      const dc = r.doorAxis == null ? x + w / 2 : l + (r.doorAxis - q.left) * k, gap = r.gap ? r.gap * k : Math.min(k * .874, w * .528), sg = front ? 1 : -1
      // Door openings are drawn after all rooms, otherwise the outline of the hallway closes them.
      doors += path(`M${(dc - gap / 2).toFixed(1)} ${door.toFixed(1)}h${gap.toFixed(1)}`, 'pgap pr-' + c)
      if (c !== 's') s += path(`M${dc - gap / 2} ${door}v${gap * sg}a${gap} ${gap} 0 0 ${front ? 0 : 1} ${gap} ${-gap * sg}`, 'pl')
      if (r.openings) for (const [axis, span, , , isDoor] of r.openings) {
        const x0 = l + (axis - q.left - span / 2) * k
        s += path(`M${x0} ${edge}h${span * k}`, 'pwin0') + path(`M${x0} ${edge}h${span * k}`, isDoor ? 'pdoor' : 'pwin')
        if (isDoor) s += path(`M${x0 + span * k / 2} ${edge + 16}v-13m-4 5l4 -5 4 5`, 'pdoor', 2)
      } else if (w * r.span > .01) s += path(`M${cx - w * r.span / 2} ${edge}h${w * r.span}`, 'pwin0') + path(`M${cx - w * r.span / 2} ${edge}h${w * r.span}`, c === 'e' ? 'pdoor' : 'pwin')
    }
    // Label: number, name and area where they fit, otherwise the number only (the list has the rest).
    const chars = name.length * 7.2, full = w > chars + 12 && (turn ? turn.d * k : d) > 66 && c !== 'v', area = o.pending ? '' : `${f(r.area)} ${m2}`
    s += full ? `<g class="ptag"><rect x="${cx - chars / 2 - 8}" y="${cy - 19}" width="${chars + 16}" height="39" rx="7"/>${text(cx, cy + (area ? -2 : 5), name, 13)}${text(cx, cy + 14, area, 12, 'class="pa"')}</g>` : `<circle cx="${cx}" cy="${cy}" r="11" class="pn"/>${text(cx, cy + 4, r.index + 1, 11, 'class="pnt"')}`
    out += `<g class="proom${o.active === r.index ? ' on' : ''}" data-room="${r.index}"><title>${two(r.index + 1)} · ${name}${area && ' · ' + area}</title>${s}</g>`
  }
  if (q.voidX) { const x = l + (q.voidX - q.left) * k, y = t + (q.depth1 + q.mid) * k; out += path(`M${x} ${y}L${l + u} ${t + v}M${l + u} ${y}L${x} ${t + v}`, 'pl') + text((x + l + u) / 2, (y + t + v) / 2, W.void[lang]) }
  if (q.twin) {
    const z = t + (q.depth1 + q.mid / 2) * k, X = a => l + (a - q.left) * k
    out += `<g pointer-events="none">${path(`M${X(6.13)} ${z + 9}H${X(-3.83)}v-21l-5 6m5 -6l5 6`, 'proute')}</g>`
  }
  if (h.id === 'h214' && q.loft) {
    // Areas under the slopes where the headroom has to be confirmed.
    const [a, b, c, e, top] = initialSurvey.h214.peaks[0], H = initialSurvey.h214.grade + q.stair.rise, g = (H + 2.18 - e) / (top - e)
    for (const [p, r] of [[a, a + (c - a) * g], [b + (c - b) * g, b]]) out += rect(l + (p - q.left) * k, t, (r - p) * k, v, 'plow')
  }
  if (q.twin) for (const [a, b] of [[0, q.depth1], [q.depth1 + q.mid, q.d]]) { const [X0, X1] = [ring[1][0], ring[4][0]]; out += `<rect x="${l + X0 * k}" y="${t + a * k}" width="${(X1 - X0) * k}" height="${(b - a) * k}" class="pbelow"/>` + text(l + (X0 + X1) / 2 * k, t + (a + b) / 2 * k + 5, W.below[lang], 13, 'class="pa"') }
  // Interior partitions of adjoining rooms share one line, the outer walls are drawn last.
  out += `<g pointer-events="none">${doors}</g><polygon points="${outline}" class="pwall" pointer-events="none"/>`
  // Windows of the side walls, the same list as in the model.
  const sides = (q.sideGlass || []).map(([z, w]) => [q.w, z, w]).concat(h.id === 'custom' ? sideWindows(q, q.d).map(o => [o.side < 0 ? 0 : q.w, o.z, o.w]) : [])
  for (const [x, z, w] of sides) { const at = `M${(l + x * k).toFixed(1)} ${(t + (z - w / 2) * k).toFixed(1)}v${(w * k).toFixed(1)}`; gaps += path(at, 'pwin0') + path(at, 'pwin') }
  const reopen = q.rooms.filter(r => r.row !== 2).map(r => { const x = l + r.x * k, w = r.w * k, edge = r.row === 1 ? t + (r.z + r.d) * k : t + r.z * k; return r.openings ? r.openings.map(([a, s, , , dr]) => path(`M${l + (a - q.left - s / 2) * k} ${edge}h${s * k}`, 'pwin0') + path(`M${l + (a - q.left - s / 2) * k} ${edge}h${s * k}`, dr ? 'pdoor' : 'pwin')).join('') : r.span > .01 ? path(`M${x + w / 2 - w * r.span / 2} ${edge}h${w * r.span}`, 'pwin0') + path(`M${x + w / 2 - w * r.span / 2} ${edge}h${w * r.span}`, r.code === 'e' ? 'pdoor' : 'pwin') : '' }).join('')
  out += `<g pointer-events="none">${reopen}${gaps}</g>`
  const label = levelName(h, level, lang) + (o.pending ? ' · ' + W.pending[lang] : ` · ${f(q.A)} ${m2}`)
  const L = l + x0 * k, top = t + z0 * k, size = n => f(Math.round(n * 10) / 10)
  const dims = path(`M${L} ${top - 10}v-22m0 8h${u}m0 -8v22M${L - 10} ${top}h-22m8 0v${v}m-8 0h22`, 'pdim') + text(L + u / 2, top - 31, `${q.outline ? size(x1 - x0) : f(q.w)} ${W.m[lang]}`, 14) + `<g transform="translate(${L - 31} ${top + v / 2}) rotate(-90)">${text(0, 0, `${q.outline ? size(z1 - z0) : f(q.d)} ${W.m[lang]}`, 14)}</g>`
  return `<svg class="plan" viewBox="0 0 ${VW} ${VH}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}">${text(VW / 2, 26, label, 17, 'class="ph"')}${dims}${out}</svg>`
}
// h186: dimensions and angle of the living wing, which is turned towards the garden.
export function courtSVG(lang) {
  const p = ([x, z]) => [Math.round((410 + 23 * x) * 100) / 100, Math.round((298 + 23 * z) * 100) / 100], pt = courtPoint, t = (hy, ru, en) => T(hy, ru, en)[lang]
  const poly = (xy, c) => `<polygon class="${c}" points="${xy.map(q => p(q).join(',')).join(' ')}"/>`, line = (a, b, c) => `<path d="M${p(a).join(' ')}L${p(b).join(' ')}" class="${c}"/>`, text = (x, y, s, z = 15) => `<text x="${x}" y="${y}" font-size="${z}">${s}</text>`
  const v = pt(-8.95, -4.37), mid = p(pt(-4.475, -2.185))
  let b = [[-8.03, -1.33, -1.91], [-1.33, 3.59, -.53], [3.59, 9, 1.65]].map(([l, r, z]) => poly([[l, -10], [r, -10], [r, z], [l, z]], 'pr')).join('')
  b += poly([[-8.03, -1.93], [-1.36, -1.93], [-1.36, -.17], pt(-7.12, -2.91), [v[0] + .16, v[1] + .22]], 'pr pr-l') + poly([pt(-8.95, 0), pt(0, 0), pt(0, -4.37), pt(-8.95, -4.37)], 'pr pr-l')
  b += line(pt(-7.87, 0), pt(-.67, 0), 'pwin') + line([4.55, 1.65], [8.17, 1.65], 'pwin') + line([1.81, -.53], [3.53, -.53], 'pdoor')
  b += text(471, 317, t('Մուտք', 'Вход', 'Entrance'), 14) + `<g transform="translate(${mid.join(' ')}) rotate(${-courtAngle * 180 / Math.PI})">${text(0, -5, roomNames.l[lang], 14)}${text(0, 16, '8,95 × 4,37', 13)}</g>`
  b += text(695, 208, t('Թևի անկյունը', 'Угол крыла', 'Wing angle')) + text(695, 249, '44,7°', 27) + text(450, 520, t('Չափերը՝ մետրերով, առանց ծածկի և պատշգամբի', 'Размеры в метрах, без навеса и террасы', 'Dimensions in metres, terrace and canopy omitted'))
  return `<svg class="plan" viewBox="0 0 900 581" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${W.outline[lang]}">${text(450, 32, W.outline[lang], 17)}${b}</svg>`
}
// Hidden-line elevation. Returns RGBA pixels; side = view of the right wall.
export function elevation(h, side, width = 1400, height = 800) {
  const g = house({ ...h, scene: 'outside', garden: false }), allow = new Set(['facade', 'foundation', 'canopy', 'doors', 'roof', 'frames', 'steps', 'supports', 'sconce', 'balcony', 'guard', 'louvres', 'bands', 'glass', 'glazing', 'chimney'])
  let lo = 1e9, hi = -1e9, peak = 0
  const mesh = [...g.groups.values()].filter(m => allow.has(m.part)).map(m => { const pts = []; for (let i = 0; i < m.pos.length; i += 3) { const x = m.pos[i], y = m.pos[i + 1], z = m.pos[i + 2], q = side ? [-z, y, x] : [x, y, z]; pts.push(q); lo = Math.min(lo, q[0]); hi = Math.max(hi, q[0]); peak = Math.max(peak, y) } return [m, pts] })
  const k = Math.min((width - 180) / (hi - lo), (height - 150) / peak), ox = (width - (hi - lo) * k) / 2, ground = height - 60, depth = new Float32Array(width * height).fill(-999), tint = new Uint8Array(width * height), face = new Int16Array(width * height)
  for (const [{ idx, nor, material: s }, pts] of mesh) {
    const col = s === 'view' || s === 'glass' ? 2 : s === 'frame' || s === 'steel' ? 3 : s === 'roof' ? 4 : ['oak', 'walnut', 'cladWood'].includes(s) ? 5 : ['basalt', 'blackTuff'].includes(s) ? 6 : 1, q = pts.map(([x, y, z]) => [ox + (x - lo) * k, ground - y * k, z])
    for (let j = 0; j < idx.length; j += 3) {
      const a = q[idx[j]], b = q[idx[j + 1]], c = q[idx[j + 2]], den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
      if (Math.abs(den) < .05) continue
      const v = idx[j] * 3, id = col * 100 + Math.abs(Math.round(nor[v] * 20 + nor[v + 1] * 45 + nor[v + 2] * 12))
      for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(height - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); y++) for (let x = Math.floor(Math.min(a[0], b[0], c[0])); x <= Math.ceil(Math.max(a[0], b[0], c[0])); x++) {
        const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / den, w = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / den, p = 1 - u - w
        if (u < -1e-5 || w < -1e-5 || p < -1e-5) continue
        const i = y * width + x, z = u * a[2] + w * b[2] + p * c[2]
        if (z >= depth[i]) { depth[i] = z; face[i] = id; tint[i] = col }
      }
    }
  }
  const colors = [[247, 246, 241], [236, 230, 215], [197, 214, 214], [58, 72, 67], [142, 150, 144], [201, 170, 126], [120, 124, 119], [35, 61, 49]], data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < depth.length; i++) {
    const x = i % width, y = Math.floor(i / width), n = tint[i], e = j => face[i] !== face[j] || Math.abs(depth[i] - depth[j]) > .25, ink = y >= ground && y < ground + 2 && x > 50 && x < width - 50 || e(i + 1) || e(i + width) || e(i - 1) || e(i - width)
    const c = colors[ink ? 7 : n], shade = !ink && (n === 1 && y % 22 === 0 || n === 4 && (x + y * 2) % 21 === 0 || n === 5 && x % 11 === 0) ? 16 : 0
    data[i * 4] = c[0] - shade; data[i * 4 + 1] = c[1] - shade; data[i * 4 + 2] = c[2] - shade; data[i * 4 + 3] = 255
  }
  return { data, width, height, top: peak, span: hi - lo }
}
export { floorRise }
