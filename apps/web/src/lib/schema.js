import { SITE_ORIGIN, HTML_LANG } from './routes.js'
import { isMissing } from './facts.js'
import { localParts, addDays } from './studio/time.js'

// One @graph per page (v1 L2/L8): Bakery + WebSite on every page, plus the page node.
// Rules: only values visible on the page; no self-serving review stars; nothing for missing facts.
export const BAKERY_ID = `${SITE_ORIGIN}/#bakery`
export const WEBSITE_ID = `${SITE_ORIGIN}/#website`

// A node left with nothing but its type says nothing.
const says = (v) => !(v && typeof v === 'object') || (Array.isArray(v) ? v.length > 0 : Object.keys(v).some((k) => k !== '@type'))
const clean = (obj) => {
  if (Array.isArray(obj)) return obj.map(clean).filter((v) => v !== undefined)
  if (obj && typeof obj === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(obj)) {
      const c = clean(v)
      if (c !== undefined && says(c)) out[k] = c
    }
    return out
  }
  return isMissing(obj) ? undefined : obj
}

// Days an active exceptional closure (« Reste de la journée », « Jusqu’au… ») keeps the shop closed, from
// today to the day before it reopens (60 days at most); with no reopening date, today only.
export function closureDays(shop = {}, now = new Date()) {
  const c = shop?.closure
  if (!c?.active) return []
  const today = localParts(now).iso
  if (!c.until) return [today]
  const until = new Date(c.until)
  if (until.getTime() <= new Date(now).getTime()) return []
  const reopens = localParts(until).iso
  const days = []
  for (let d = today; d < reopens && days.length < 60; d = addDays(d, 1)) days.push(d)
  return days.length ? days : [today]
}

export function bakeryNode(business = {}, shop = {}, locale = 'fr', specialDays = [], { now = new Date() } = {}) {
  const a = business.address || {}
  const hours = (shop.hours || []).map((h) => ({
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: h.day,
    opens: h.opens,
    closes: h.closes,
  }))
  // Special days shown in the hours table (holidays, exceptional closures): closed = 00:00–00:00 (schema.org).
  // An exceptional closure (the site's banner) closes each of its days too, over any special day.
  const closed = closureDays(shop, now)
  const special = [...closed.map((date) => ({ date, state: 'closed' })), ...(specialDays || []).filter((d) => !closed.includes(d.date))]
    .filter((d) => d.state === 'closed' || (d.opens && d.closes && ['open', 'special'].includes(d.state)))
    .sort((x, y) => String(x.date).localeCompare(String(y.date)))
    .map((d) => ({
      '@type': 'OpeningHoursSpecification',
      validFrom: d.date,
      validThrough: d.date,
      opens: d.state === 'closed' ? '00:00' : d.opens,
      closes: d.state === 'closed' ? '00:00' : d.closes,
    }))
  return {
    '@type': 'Bakery',
    '@id': BAKERY_ID,
    name: business.name,
    alternateName: business.alternateName,
    // The registered name, as in every page's footer (Registraire, NEQ 1177082220): it tells the shop apart from the
    // perfume and the other « Coco Vanille » businesses.
    legalName: business.legalName,
    // The Québec enterprise number, visible in every footer.
    identifier: business.neq ? { '@type': 'PropertyValue', propertyID: 'NEQ', value: business.neq } : undefined,
    description: business.categorySentence,
    url: `${SITE_ORIGIN}/`,
    telephone: business.phone,
    email: business.email,
    priceRange: business.priceRange,
    address: {
      '@type': 'PostalAddress',
      streetAddress: a.street,
      addressLocality: a.city,
      addressRegion: a.region,
      postalCode: a.postalCode,
      addressCountry: a.country,
    },
    geo: business.geo && business.geo.lat ? { '@type': 'GeoCoordinates', latitude: business.geo.lat, longitude: business.geo.lng } : undefined,
    hasMap: business.google && business.google.cid ? `https://maps.google.com/?cid=${business.google.cid}` : undefined,
    openingHoursSpecification: hours,
    specialOpeningHoursSpecification: special,
    sameAs: (business.sameAs || []).filter((s) => s.verified).map((s) => s.url),
    knowsLanguage: (business.languagesServed || ['fr']).map((l) => HTML_LANG[l]),
    // The cell number, shown in every footer, books the creative workshops (the shop's reel of 2026-10-22, 20b S-19).
    // inLanguage is not a LocalBusiness property (schema.org): the WebPage node carries the page's language.
    contactPoint: business.mobile
      ? { '@type': 'ContactPoint', telephone: business.mobile, contactType: locale === 'en' ? 'Creative workshop bookings' : 'Réservation des ateliers créatifs', availableLanguage: 'fr-CA' }
      : undefined,
  }
}

// The Zoo de Granby, named by the Zoo page (research/22d §4.5): its visitor address from the Zoo's own « Horaire et
// directions » page; no hours, prices or ratings (they are not ours, and they change).
export const ZOO_DE_GRANBY = {
  '@type': 'Zoo',
  name: 'Zoo de Granby',
  url: 'https://www.zoodegranby.com/',
  address: { '@type': 'PostalAddress', streetAddress: '1050, boulevard David-Bouchard Nord', addressLocality: 'Granby', addressRegion: 'QC', postalCode: 'J2H 0Y6', addressCountry: 'CA' },
}

export function websiteNode() {
  return { '@type': 'WebSite', '@id': WEBSITE_ID, url: `${SITE_ORIGIN}/`, name: 'Pâtisserie Coco Vanille', publisher: { '@id': BAKERY_ID } }
}

export function webPageNode({ url, name, description, locale, dateModified, datePublished, type = 'WebPage', mentions }) {
  return {
    '@type': type,
    '@id': `${url}#webpage`,
    url,
    name,
    description,
    inLanguage: HTML_LANG[locale],
    isPartOf: { '@id': WEBSITE_ID },
    about: { '@id': BAKERY_ID },
    mentions,
    datePublished,
    dateModified,
  }
}

// A Journal post (components/templates/journal.js), from what the post page shows: the h1, the byline's dates (with
// their offset), the category label, the business as author (the byline names its team) and the sources list.
// No description (the meta description is not on the page: the WebPage node keeps it). An image only for the shop's
// own photo, never an illustration, so a stock picture is never presented as the shop's.
export function blogPostingNode({ url, post, locale, business, published, modified, section, ownImageUrl = null }) {
  return {
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    mainEntityOfPage: { '@id': `${url}#webpage` },
    url,
    headline: post?.h1,
    inLanguage: HTML_LANG[locale],
    datePublished: published,
    dateModified: modified,
    articleSection: section,
    author: [{ '@type': 'Organization', name: business?.name, url: `${SITE_ORIGIN}/` }],
    publisher: { '@id': BAKERY_ID },
    isPartOf: { '@id': WEBSITE_ID },
    image: ownImageUrl ? [ownImageUrl] : undefined,
    citation: (post?.sources || []).map((s) => ({ '@type': 'CreativeWork', name: s.label, url: s.url })),
  }
}

export function breadcrumbNode(url, crumbs) {
  if (!crumbs || crumbs.length < 2) return undefined
  return {
    '@type': 'BreadcrumbList',
    '@id': `${url}#breadcrumb`,
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.url })),
  }
}

// Availability per 06 (k): BackOrder + date for returning seasonal items, PreOrder only for never-sold items.
const AVAILABILITY = {
  instock: 'https://schema.org/InStock',
  soldout: 'https://schema.org/SoldOut',
  backorder: 'https://schema.org/BackOrder',
  preorder: 'https://schema.org/PreOrder',
  discontinued: 'https://schema.org/Discontinued',
}

// `offer` is the ordering engine's state (productOfferState): the same answer as the badge on the page.
// Without it (tests, feeds built elsewhere) the catalogue field decides.
const DATED = ['https://schema.org/BackOrder', 'https://schema.org/PreOrder']

export function productNode({ product, url, imageUrls = [], offer = null }) {
  // Pre-orders closed but in today's display case (the last Yule logs): the page says « Au comptoir » (site/offer.js
  // atCounter), and so does the offer.
  const lastOnes = offer?.reason === 'season_closed' && product.vitrine
  const availability = (lastOnes && 'https://schema.org/InStoreOnly') || offer?.schemaAvailability || AVAILABILITY[product.availability] || AVAILABILITY.instock
  const starts = offer ? (DATED.includes(availability) && offer.availabilityDate) || undefined : ['backorder', 'preorder'].includes(product.availability) ? product.availabilityDate : undefined
  // A price the owner has not checked yet stays on the page, marked « indicatif », and out of the structured data.
  const offers = (product.priceEstimated ? [] : product.variants || [])
    .filter((v) => !isMissing(v.priceCents))
    .map((v) => ({
      '@type': 'Offer',
      name: v.label,
      price: (v.priceCents / 100).toFixed(2),
      priceCurrency: 'CAD',
      availability,
      availabilityStarts: starts,
      url,
      seller: { '@id': BAKERY_ID },
    }))
  // No confirmed price, or no photo of the shop's own (an illustration is never given as the product's): Google reports a
  // Product without its offer or its image as invalid. A MenuItem requires neither and still says what the shop makes, with
  // its price when there is one; the Product comes back by itself with the price and the photo.
  if (!offers.length || !imageUrls.length) return { '@type': 'MenuItem', '@id': `${url}#product`, name: product.title, description: product.summary, url, image: imageUrls, offers: offers.length ? offers : undefined }
  return {
    '@type': 'Product',
    '@id': `${url}#product`,
    name: product.title,
    description: product.summary,
    image: imageUrls,
    // The bakery itself (an Organization), as the visible page says « Pâtisserie Coco Vanille ».
    brand: { '@id': BAKERY_ID },
    offers,
  }
}

export function graph(nodes) {
  return clean({ '@context': 'https://schema.org', '@graph': nodes.filter(Boolean) })
}
