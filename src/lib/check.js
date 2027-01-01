// Rules for the request form and number words. Kept apart from the page code so that they can be tested.

// The visitor types the number, so the written form is checked first: one leading plus, digits and usual
// separators only. Letters and other signs are an error, never silently removed.
export const validPhone = v => { const s = String(v).trim(); return /^\+?[\d\s().\-\u2010-\u2015]+$/.test(s) && /^\d{8,15}$/.test(s.replace(/\D/g, '')) && balanced(s) }
const balanced = s => { let n = 0; for (const c of s) { if (c === '(') n++; if (c === ')') n--; if (n < 0 || n > 1) return false } return !n }
export const cleanPhone = v => String(v).trim().replace(/[^\d+]/g, '')

const local = /^[\p{L}\p{N}!#$%&'*+/=?^_`{|}~-]+(?:\.[\p{L}\p{N}!#$%&'*+/=?^_`{|}~-]+)*$/u, label = /^[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?$/u
export function validEmail(v) {
  const s = String(v).trim(), at = s.lastIndexOf('@'); if (at < 1 || s.length > 254) return false
  const name = s.slice(0, at), parts = s.slice(at + 1).split('.')
  return name.length <= 64 && local.test(name) && parts.length > 1 && parts.every(p => label.test(p)) && /^(?:\p{L}{2,}|xn--[a-z0-9-]+)$/iu.test(parts.at(-1))
}

// forms: "год|года|лет" (one, few, many), "year|years" (one, other) or a single word.
export function plural(n, lang, forms) {
  const f = forms.split('|'), rule = new Intl.PluralRules(lang).select(n)
  return f.length === 3 ? f[{ one: 0, few: 1 }[rule] ?? 2] : f.length === 2 ? f[rule === 'one' ? 0 : 1] : f[0]
}
