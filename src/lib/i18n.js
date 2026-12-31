export { langs } from '../data/site.js'
export const pick = (v, lang) => v == null ? '' : typeof v === 'string' ? v : v[lang] ?? v.ru
const group = n => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')
// 41400000 -> "41 400 000 AMD"
export const money = (amd, currency = 'AMD', rate = 390) => currency === 'USD' ? '$' + group(Math.round(amd / rate / 50) * 50) : (amd < 0 ? '−' : '') + group(amd) + '\u00a0AMD'
// 8.4 -> "8,4" (hy, ru) or "8.4" (en)
export const num = (v, lang, digits = 1) => { const s = (Math.round(v * 10 ** digits) / 10 ** digits).toString(); return lang === 'en' ? s : s.replace('.', ',') }
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
