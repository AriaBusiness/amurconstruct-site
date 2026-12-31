// Price editor (Russian only, closed for search engines). It edits a copy of prices.json in the
// browser and hands it over as a file or as a commit to the repository. No password is stored:
// publishing is possible only with a GitHub key that the owner types in.
import published from '../data/prices.json'
import { houses } from '../data/houses.js'
import { fields, steps } from '../data/options.js'
import { checkPrices } from '../lib/prices.js'
import { estimate } from '../lib/calc.js'
import { fromHouse } from '../lib/state.js'
import { esc, money } from '../lib/i18n.js'
import { icon } from '../lib/icons.js'

const REPO = 'AriaBusiness/amurconstruct-site', FILE = 'src/data/prices.json', KEY = 'amur:priceDraft'
const root = document.getElementById('admin'), $ = s => root.querySelector(s), clone = o => JSON.parse(JSON.stringify(o))
let P = clone(published), old = clone(published)
try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && !checkPrices(d).length) P = d } catch { /* no draft */ }

const get = (o, p) => p.split('.').reduce((a, k) => a?.[k], o), put = (o, p, v) => { const k = p.split('.'), l = k.pop(); at(o, k.join('.'))[l] = v }
const at = (o, p) => p ? get(o, p) : o
const optionName = id => { for (const f of fields.values()) for (const o of f.options || []) if (o.id === id) return o.label.ru }
// Titles of the calculator groups. "*" takes the names from the designer options.
const groups = [
  ['Основные работы, за м² дома', { 'service.turnkey': 'Под ключ', 'service.shell': 'Черновой', 'service.renovation': 'Ремонт' }],
  ['Стены, крыша, окна: доплата за м²', 'perM2', ['walls', 'roofShape', 'roofMaterial', 'windows', 'finish']],
  ['Фасад, за м²', 'facade'], ['Отопление (тёплый пол за м², остальное за комплект)', 'heating'],
  ['Интерьер', 'interior', ['floorMat', 'wallFinish', 'bathStyle', 'stairs', 'stairsMat'], 'Пол и стены за м², санузел и лестница за штуку, материал лестницы — множитель'],
  ['Помещения', { 'rooms.basementPerM2': 'Подвал, за м²', 'rooms.cellar': 'Винный погреб', 'rooms.extraBathroom': 'Дополнительный санузел', 'rooms.techRoom': 'Котельная', 'rooms.laundry': 'Постирочная', 'rooms.poolIndoor': 'Зал бассейна в подвале' }],
  ['Системы', { 'systems.acPerRoom': 'Кондиционер, за комнату', 'systems.ventPerM2': 'Вентиляция, за м²', 'systems.solar': 'Солнечные панели', 'systems.smart': 'Умный дом', 'systems.cctv': 'Видеонаблюдение', 'systems.alarm': 'Сигнализация', 'systems.ev': 'Зарядка электромобиля' }],
  ['Детали дома', { 'details.chimney': 'Дымоход', 'details.slats': 'Деревянные рейки', 'details.terrace': 'Терраса' }],
  ['Участок', { 'land.prepPerM2': 'Подготовка, за м² участка', 'land.terrain.slope': 'Небольшой уклон, доля от основных работ', 'land.terrain.steep': 'Крутой склон, доля от основных работ', 'land.utilities.partial': 'Коммуникации частично', 'land.utilities.none': 'Коммуникаций нет' }],
  ['Гараж', 'garage'], ['Летняя кухня', 'kitchenType'], ['Постройки', { gazebo: 'Беседка', sauna: 'Сауна' }],
  ['Детская зона', { 'kids.surface': 'Покрытие', 'kids.kidsPlayset': 'Игровой комплекс', 'kids.kidsSandbox': 'Песочница', 'kids.kidsTrampoline': 'Батут', 'kids.kidsHouse': 'Домик' }],
  ['Бассейн: размер', 'pool.size'], ['Бассейн: форма и оборудование', { 'pool.shape.rect': 'Прямоугольный', 'pool.shape.lshape': 'Г-образный', 'pool.shape.jacuzzi': 'С джакузи', 'pool.poolLight': 'Подсветка', 'pool.poolHeat': 'Подогрев', 'pool.poolCover': 'Покрытие' }],
  ['Водные элементы', { 'water.fountain': 'Фонтан', 'water.pond': 'Пруд', 'water.waterfall': 'Водопад' }], ['Ландшафт, за м²', 'landscapePerM2'], ['Автополив', { irrigationPerM2: 'За м² сада' }], ['Забор, за метр', 'fencePerM'],
  ['Освещение участка', { 'lights.lightPath': 'Дорожки', 'lights.lightFacade': 'Фасад', 'lights.lightTrees': 'Деревья', 'lights.lightGarland': 'Гирлянды' }]
]
const input = (p, name) => { const v = get(P, p); return v === undefined ? '' : `<label class="priceField"><span>${esc(name)}</span><input type="text" inputmode="decimal" data-p="${p}" value="${show(v)}" autocomplete="off"></label>` }
const show = v => Number.isInteger(v) ? String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : String(v).replace('.', ',')
const parse = s => { const v = s.replace(/[\s\u00a0]/g, '').replace(',', '.').replace('−', '-'); return /^-?\d+(\.\d+)?$/.test(v) ? +v : NaN }
function group([title, what, list, note]) {
  let body
  if (typeof what === 'object') body = Object.entries(what).map(([p, n]) => input(p, n)).join('')
  else if (list) body = list.map(k => `<h4>${esc((fields.get(k).label || steps.find(q => q.id === fields.get(k).step).title).ru)}</h4>${Object.keys(get(P, `${what}.${k}`)).map(o => input(`${what}.${k}.${o}`, fields.get(k).options.find(q => q.id === o)?.label.ru || o)).join('')}`).join('')
  else body = Object.keys(at(P, what)).map(o => input(`${what}.${o}`, optionName(o) || o)).join('')
  return `<details class="paramGroup"><summary><span>${title}</span>${icon('plus')}</summary><div class="stepBody priceGrid">${note ? `<p class="notes">${note}</p>` : ''}${body}</div></details>`
}
function draw() {
  root.innerHTML = `<header class="adminHead"><div><p class="tag">Amur Construct</p><h1>Цены</h1><p class="notes">Страница закрыта для поиска. Изменения видны только вам, пока вы их не опубликуете.</p></div><a class="lineBtn" href="${document.documentElement.dataset.base}ru/">На сайт${icon('go')}</a></header>
<section><div class="flex"><h2>18 домов</h2><label class="check"><input type="checkbox" id="demo"${P.demo ? ' checked' : ''}><span>Показывать пометку «примерная цена»</span></label></div>
<div class="popScroll"><table class="priceTable adminTable"><thead><tr><th>№</th><th>Дом</th><th>Под ключ, AMD</th><th>Черновой, AMD</th><th>Черновой от «под ключ»</th></tr></thead><tbody>${houses.map(h => `<tr data-row="${h.id}"><td>${String(h.no).padStart(2, '0')}</td><th scope="row">${h.name.ru}<small>${h.tier === 'premium' ? 'Премиум' : 'Доступный'}</small></th>${['turnkey', 'shell'].map(p => `<td><input type="text" inputmode="numeric" data-p="houses.${h.id}.${p}" value="${show(P.houses[h.id][p])}" aria-label="${h.name.ru}, ${p === 'turnkey' ? 'под ключ' : 'черновой'}" autocomplete="off"></td>`).join('')}<td data-share></td></tr>`).join('')}</tbody></table></div>
<div class="bulk"><label class="priceField"><span>Изменить все цены домов на, %</span><input type="text" id="pct" inputmode="decimal" value="5"></label><button type="button" class="pill outline" id="bulk">Применить</button></div></section>
<section><h2>Калькулятор конструктора</h2><p class="notes">Эти расценки складываются в стоимость дома, который посетитель собрал сам.</p>${groups.map(group).join('')}<div class="priceGrid">${input('usdRate', 'Курс: драмов за 1 доллар')}${input('mortgage.rate', 'Ипотека: ставка для примера, %')}</div>
<details class="paramGroup"><summary><span>Сравнение калькулятора с ценами домов</span>${icon('plus')}</summary><div class="stepBody" id="check"></div></details></section>
<section class="adminSave" id="saveBox"><h2>Изменения</h2><div id="diff"></div><p class="err" id="errors" hidden></p><div class="btnRow"><button type="button" class="pill dark" id="download">${icon('save')}Скачать prices.json</button><button type="button" class="pill outline" id="revert">Отменить всё</button><label class="pill outline">Загрузить файл<input type="file" id="file" accept="application/json,.json" class="vh"></label></div>
<details class="paramGroup"><summary><span>Опубликовать на сайте</span>${icon('plus')}</summary><div class="stepBody"><p class="notes">Нужен ключ GitHub с правом записи в репозиторий ${REPO} (Fine-grained token, Contents: Read and write). Ключ используется один раз и нигде не сохраняется. После сохранения сайт пересобирается сам за несколько минут.</p><label class="priceField"><span>Ключ GitHub</span><input type="password" id="token" autocomplete="off" spellcheck="false"></label><button type="button" class="pill dark" id="publish">Опубликовать цены</button><p class="formNote" id="pubNote" role="status"></p></div></details></section>`
  update()
}
function diffs() { const out = [], walk = (a, b, p) => { for (const k of Object.keys(b)) if (b[k] && typeof b[k] === 'object') walk(a?.[k], b[k], p + k + '.'); else if (a?.[k] !== b[k]) out.push([p + k, a?.[k], b[k]]) }; walk(old, P, ''); return out }
const names = { turnkey: 'под ключ', shell: 'черновой' }
function pathName(p) { const k = p.split('.'); if (k[0] === 'houses') return `${houses.find(h => h.id === k[1]).name.ru}, ${names[k[2]]}`; if (p === 'demo') return 'Пометка «примерная цена»'; const l = $(`[data-p="${p}"]`)?.closest('label')?.querySelector('span')?.textContent; return l || p }
function update() {
  const bad = checkPrices(P), d = diffs(); try { d.length ? localStorage.setItem(KEY, JSON.stringify(P)) : localStorage.removeItem(KEY) } catch { /* private mode */ }
  for (const r of root.querySelectorAll('[data-row]')) { const q = P.houses[r.dataset.row], k = q.shell / q.turnkey; r.querySelector('[data-share]').textContent = Math.round(k * 100) + '%'; r.classList.toggle('bad', !(k < 1)) }
  const invalid = [...root.querySelectorAll('[data-p][aria-invalid=true]')].length
  $('#errors').hidden = !bad.length && !invalid; $('#errors').textContent = invalid ? 'Есть поля, где введено не число.' : bad.length ? 'Проверьте: ' + bad.map(b => b.replace(/^(h\d+)/, id => houses.find(h => h.id === id)?.name.ru || id).replace('shell is not cheaper than turnkey', 'черновой не дешевле варианта под ключ')).join('; ') : ''
  for (const id of ['download', 'publish']) $('#' + id).disabled = !!(bad.length || invalid || id === 'publish' && !d.length)
  $('#revert').disabled = !d.length && !invalid
  $('#diff').innerHTML = d.length ? `<table class="breakdown">${d.slice(0, 60).map(([p, a, b]) => `<tr><td>${esc(pathName(p))}</td><td>${typeof a === 'number' ? show(a) : a ? 'да' : 'нет'} → <b>${typeof b === 'number' ? show(b) : b ? 'да' : 'нет'}</b></td></tr>`).join('')}</table>${d.length > 60 ? `<p class="notes">и ещё ${d.length - 60}</p>` : ''}` : '<p class="notes">Изменений нет.</p>'
  $('#check').innerHTML = `<table class="breakdown">${houses.map(h => { const s = fromHouse(h), a = estimate(s, P, 'turnkey').total, b = P.houses[h.id].turnkey; return `<tr><td>${h.name.ru}</td><td>${money(a)} / ${money(b)} · ${Math.round(a / b * 100)}%</td></tr>` }).join('')}</table><p class="notes">Слева расчёт конструктора для похожего дома, справа цена из каталога.</p>`
}
root.addEventListener('input', e => { const p = e.target.dataset.p; if (!p) return; const v = parse(e.target.value); e.target.setAttribute('aria-invalid', Number.isNaN(v)); if (!Number.isNaN(v)) put(P, p, v); update() })
root.addEventListener('focusout', e => { const p = e.target.dataset.p; if (p && e.target.getAttribute('aria-invalid') !== 'true') e.target.value = show(get(P, p)) })
root.addEventListener('change', async e => {
  if (e.target.id === 'demo') { P.demo = e.target.checked; update() }
  if (e.target.id === 'file') { try { const o = JSON.parse(await e.target.files[0].text()), bad = checkPrices(o); if (bad.length) throw Error(bad[0]); P = o; draw() } catch (x) { $('#errors').hidden = false; $('#errors').textContent = 'Файл не подошёл: ' + x.message } }
})
const text = () => JSON.stringify(P, null, 2) + '\n'
root.addEventListener('click', async e => {
  const id = e.target.closest('button')?.id
  if (id === 'bulk') { const k = parse($('#pct').value); if (!(Math.abs(k) <= 50)) return; for (const q of Object.values(P.houses)) for (const n of ['turnkey', 'shell']) q[n] = Math.round(q[n] * (1 + k / 100) / 1e5) * 1e5; draw() }
  if (id === 'revert') { P = clone(old); draw() }
  if (id === 'download') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text()], { type: 'application/json' })); a.download = 'prices.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) }
  if (id === 'publish') publish()
})
async function publish() {
  const note = $('#pubNote'), token = $('#token').value.trim(), button = $('#publish'); if (!token) { note.textContent = 'Введите ключ GitHub.'; return }
  button.disabled = true; note.textContent = 'Сохраняем…'
  const url = `https://api.github.com/repos/${REPO}/contents/${FILE}`, headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' }
  try {
    const r = await fetch(url, { headers }); if (!r.ok) throw Error(r.status === 401 ? 'ключ не подошёл' : r.status === 404 ? 'нет доступа к репозиторию' : 'ответ ' + r.status)
    const j = await r.json(), live = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\s/g, '')), c => c.charCodeAt(0))))
    if (JSON.stringify(live) !== JSON.stringify(old)) throw Error('цены на сайте уже изменил кто-то другой. Обновите страницу и повторите')
    const bytes = new TextEncoder().encode(text()); let bin = ''; for (const b of bytes) bin += String.fromCharCode(b)
    const w = await fetch(url, { method: 'PUT', headers, body: JSON.stringify({ message: 'Update prices', content: btoa(bin), sha: j.sha }) }); if (!w.ok) throw Error('ответ ' + w.status)
    old = clone(P); localStorage.removeItem(KEY); update(); note.textContent = 'Готово. Сайт обновится через несколько минут.'
  } catch (x) { note.textContent = 'Не удалось: ' + x.message } finally { $('#token').value = ''; button.disabled = !diffs().length }
}
draw()
