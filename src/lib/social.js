// Links to the pages of the company in social networks. Only the ones filled in src/data/site.js are shown.
import { site } from '../data/site.js'
import { icon } from './icons.js'

const names = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook' }
export const socialUrls = Object.values(site.social).filter(Boolean)
// wide: icon with the name next to it
export const socialLinks = (t, wide) => socialUrls.length ? `<div class="social${wide ? ' wide' : ''}" role="group" aria-label="${t('follow')}">${Object.entries(site.social).filter(([, u]) => u).map(([n, u]) => `<a href="${u}" target="_blank" rel="me noopener"${wide ? '' : ` aria-label="${names[n]}" title="${names[n]}"`}>${icon(n)}${wide ? names[n] : ''}</a>`).join('')}</div>` : ''
