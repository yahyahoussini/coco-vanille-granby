// The codes Google, Pinterest, Meta and Bing give to prove that the site is the shop's (Studio › Plus › Google, Pinterest et
// Meta, global « site-codes »). Each one goes on every public page as its <meta> tag (components/site/SiteCodes.js): they
// are public by nature. Pure module: the global, the Studio action, the screen, the site and the unit tests read it.

// `how`: the name each service gives to this method on its own screen, so the person takes the tag and not the DNS code.
export const SITE_CODES = [
  { key: 'google', label: 'Google', meta: 'google-site-verification', how: 'Search Console › « Balise HTML ». Inutile si votre domaine y est déjà validé.' },
  { key: 'pinterest', label: 'Pinterest', meta: 'p:domain_verify', how: 'Comptes revendiqués › « Ajouter une balise HTML ».' },
  { key: 'meta', label: 'Meta (Facebook et Instagram)', meta: 'facebook-domain-verification', how: 'Domaines › « Ajouter une balise méta ».' },
  { key: 'bing', label: 'Bing', meta: 'msvalidate.01', how: 'Webmaster Tools › « Balise méta HTML ».' },
]

const CODE = /^[A-Za-z0-9_-]{8,128}$/
// The same services' other method, a line for the domain's DNS: it looks like a code, and does nothing on a page.
const DNS = /^(google-site-verification|facebook-domain-verification|pinterest-site-verification)\s*=/i
const attribute = (tag, name) => new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(tag)?.slice(1).find((v) => v !== undefined) ?? null

// What was pasted for one service: the whole tag or its code alone. { code } (null when the box is empty), or { error }:
//   'dns' the DNS line · 'other' another service's tag (`label` says whose) · 'format' nothing this service gives.
export function readSiteCode(key, raw) {
  // A tag that came through a message app has curly quotes.
  const text = String(raw ?? '').replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").trim()
  if (!text) return { code: null }
  if (DNS.test(text)) return { error: 'dns' }
  let code = text
  if (/<\s*meta\b/i.test(text)) {
    const name = (attribute(text, 'name') || '').toLowerCase()
    const whose = SITE_CODES.find((c) => c.meta === name)
    if (whose && whose.key !== key) return { error: 'other', label: whose.label }
    if (!whose) return { error: 'format' }
    code = (attribute(text, 'content') || '').trim()
  }
  return CODE.test(code) ? { code } : { error: 'format' }
}

// [{ name, content }] for the tags of the public pages: only what is set, and only what a code can hold.
export const siteCodeTags = (codes) => SITE_CODES.filter(({ key }) => CODE.test(codes?.[key] || '')).map(({ key, meta }) => ({ name: meta, content: codes[key] }))
