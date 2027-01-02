// Every address of the site in one place. Armenian pages live at the root.
import { houses } from '../data/houses.js'
import { landings } from '../i18n/landings.js'
import { copy } from '../i18n/copy.js'
import { langs } from '../lib/i18n.js'
import { complexes } from '../data/renovation.js'

const at = { hy: 0, ru: 1, en: 2 }
const root = { hy: '/', ru: '/ru/', en: '/en/' }
const base = { hy: 'tneri-nakhagtser', ru: 'proekty-domov', en: 'house-designs' }
const flats = { hy: 'bnakaranneri-veranorogum', ru: 'remont-kvartir', en: 'apartment-renovation' }
export const houseSlug = h => h.name.en.toLowerCase().replace(/[^a-z]+/g, '-')
export const routes = {
  home: { hy: '/', ru: '/ru/', en: '/en/' },
  catalogue: Object.fromEntries(langs.map(l => [l, `${root[l]}${base[l]}/`])),
  renovation: Object.fromEntries(langs.map(l => [l, `${root[l]}${flats[l]}/`])),
  designer: { hy: '/3d-konstruktor/', ru: '/ru/3d-konstruktor/', en: '/en/3d-designer/' },
  contacts: { hy: '/kap/', ru: '/ru/kontakty/', en: '/en/contact/' },
  ...Object.fromEntries(landings.map(p => ['land-' + p.id, Object.fromEntries(langs.map(l => [l, `${root[l]}${p.slug[l]}/`]))])),
  ...Object.fromEntries(Object.entries(copy.cats).map(([k, c]) => ['cat-' + k, Object.fromEntries(langs.map(l => [l, `${root[l]}${base[l]}/${c.slug[at[l]]}/`]))])),
  ...Object.fromEntries(houses.map(h => [h.id, Object.fromEntries(langs.map(l => [l, `${root[l]}${base[l]}/${houseSlug(h)}/`]))])),
  ...Object.fromEntries(complexes.map(p => ['flat-' + p.slug, Object.fromEntries(langs.map(l => [l, `${root[l]}${flats[l]}/${p.slug}/`]))]))
}
