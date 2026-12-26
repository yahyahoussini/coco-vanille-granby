// Pure offer logic shared by the product, prices, calculator and seasonal templates.
// No React and relative imports only, so node --test can load it. Missing facts return null:
// the caller renders a marker, never a guess.
import { t, money, longDate } from '../../lib/i18n.js'

const positive = (n) => typeof n === 'number' && Number.isFinite(n) && n > 0

// Guests a size can feed: the top of the owner's range (« 12 à 16 portions » feeds 16), or the single number given.
export const servings = (v = {}) => (positive(v.portionsMax) ? v.portionsMax : positive(v.portionsMin) ? v.portionsMin : null)

// How big a size is drawn (SizeCake.js), beside the biggest one: its surface follows its servings. 1, down to 0.5.
export const mostServings = (variants = []) => Math.max(0, ...variants.map((v) => servings(v) || 0))
export function sizeScale(v, most) {
  const n = servings(v)
  return n && most ? Math.min(1, Math.max(0.5, Math.sqrt(n / most))) : 1
}

export function portionsText(v = {}, locale = 'fr') {
  const min = positive(v.portionsMin) ? v.portionsMin : null
  const max = positive(v.portionsMax) ? v.portionsMax : null
  if (!min && !max) return null
  if (min && max && max > min) return locale === 'en' ? `${min}–${max}` : `${min} à ${max}`
  return String(min || max)
}

// A size counted in pieces (« 48 pièces ») or a bread: the number of servings the shop records says nothing to a customer.
export const servingsCount = (v = {}, product = {}) => (product?.productionCategory || product?.category?.productionCategory) !== 'pains' && !/\b(pièces?|pieces?)(?![\p{L}])/iu.test(v.label || '')

// 8 po (20 cm) · 8-inch (20 cm): inches first (04 §3.1 rule), centimetres rounded.
export function inchesText(inches, locale = 'fr') {
  if (!positive(inches)) return null
  const cm = Math.round(inches * 2.54)
  if (locale === 'en') return `${inches}-inch (${cm} cm)`
  if (locale === 'es') return `${cm} cm (${inches} pulgadas)`
  return `${inches} po (${cm} cm)`
}

// « 8 po (20 cm) » when the label already names the inches, « Format familial · 8 po (20 cm) » otherwise.
export function sizeText(v = {}, locale = 'fr') {
  const inches = inchesText(v.sizeInches, locale)
  if (!inches) return v.label || ''
  if (!v.label) return inches
  if (new RegExp(`(^|\\D)${v.sizeInches}(\\D|$)`).test(v.label)) return `${v.label} (${Math.round(v.sizeInches * 2.54)} cm)`
  return `${v.label} · ${inches}`
}

export const priceText = (v = {}, locale = 'fr') => (positive(v.priceCents) ? money(v.priceCents, locale) : null)

// Shown only when both the price and the servings exist (prices template contract).
export function perPortionText(v = {}, locale = 'fr') {
  if (!positive(v.priceCents)) return null
  const min = positive(v.portionsMin) ? v.portionsMin : null
  const max = positive(v.portionsMax) ? v.portionsMax : null
  if (!min && !max) return null
  const high = Math.round(v.priceCents / (min || max))
  const low = Math.round(v.priceCents / (max || min))
  if (low === high) return money(high, locale)
  return locale === 'en' ? `${money(low, locale)}–${money(high, locale)}` : `${money(low, locale)} à ${money(high, locale)}`
}

// A card shows one sentence: the rest of a summary is often the same words on every product, and stays on the
// product page. Cuts at the first period followed by a capital (« 3, rue Court » has none); no such period, the whole text.
export function firstSentence(text = '') {
  const match = /^.*?\.(?=\s+\p{Lu})/su.exec(text)
  return match ? match[0] : text
}

// The products that follow this one in its family's list, then the first ones: every product is reached from its neighbours,
// not only from the list.
export function nextProducts(product, list = [], n = 8) {
  const at = list.findIndex((p) => p.id === product?.id)
  return (at < 0 ? list : [...list.slice(at + 1), ...list.slice(0, at)]).slice(0, n)
}

export function fromPriceCents(product = {}) {
  const prices = (product.variants || []).map((v) => v.priceCents).filter(positive)
  return prices.length ? Math.min(...prices) : null
}

// « 48 h » under two days, then whole days (« 3 jours »). 0 or empty = not set by the owner.
export function leadTimeText(hours, locale = 'fr') {
  if (!positive(hours)) return null
  if (hours < 48) return locale === 'en' ? `${hours} hours` : locale === 'es' ? `${hours} horas` : `${hours} h`
  const days = Math.ceil(hours / 24)
  return locale === 'en' ? `${days} days` : locale === 'es' ? `${days} días` : `${days} jours`
}

// ?invites=N → an integer between 1 and 1000, or null.
export function parseGuests(value) {
  const raw = Array.isArray(value) ? value[0] : value
  if (raw === undefined || raw === null || raw === '') return null
  const n = Number(String(raw).trim())
  return Number.isInteger(n) && n >= 1 && n <= 1000 ? n : null
}

// Sizes sure to feed at least `guests` (the bottom of the range: « 16 à 20 portions » is not promised to 20 people), smallest
// first, then cheapest. `known` counts sizes with servings,
// so the template can tell "no size is big enough" from "no servings published yet".
export function matchSizes(products = [], guests) {
  const all = []
  for (const product of products) {
    for (const variant of product.variants || []) {
      const feeds = positive(variant.portionsMin) ? variant.portionsMin : servings(variant)
      if (feeds) all.push({ product, variant, feeds })
    }
  }
  const matches = guests
    ? all
        .filter((m) => m.feeds >= guests)
        .sort((a, b) => a.feeds - b.feeds || (a.variant.priceCents ?? Infinity) - (b.variant.priceCents ?? Infinity))
    : []
  return { known: all.length, matches, largest: all.reduce((n, m) => Math.max(n, m.feeds), 0) }
}

const toDate = (v) => (v ? new Date(v) : null)
const valid = (d) => d instanceof Date && !Number.isNaN(d.getTime())

// The day of an instant in Granby, 2026-12-24.
const dayInGranby = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(d)

// Seasonal page state machine (08 P3): soon → open → full → over (« De retour en … »). Never a 404. « full » covers the
// days between the end of pre-orders and the last pickup too: `closed` tells that case from a sold-out season. A pickup
// day counts until midnight.
export function seasonState(season, { now = new Date(), products = [] } = {}) {
  if (!season) return { state: 'unknown' }
  const opens = toDate(season.preorderOpensAt)
  const closes = toDate(season.preorderClosesAt)
  const pickups = (season.pickupDates || []).map((p) => toDate(p.date)).filter(valid).sort((a, b) => a - b)
  const lastPickup = pickups.at(-1) || null
  // The days still to come: a pickup day already past is no longer an answer to « when can I pick it up? ».
  const left = pickups.filter((d) => dayInGranby(d) >= dayInGranby(now))
  const base = { opens, closes, pickups, left, lastPickup }
  if (!valid(opens) || !valid(closes)) return { ...base, state: 'unknown' }
  const closed = now > closes
  if (closed && !(lastPickup && dayInGranby(now) <= dayInGranby(lastPickup))) {
    const back = new Date(opens)
    back.setFullYear(back.getFullYear() + 1)
    return { ...base, state: 'over', back }
  }
  if (now < opens) return { ...base, state: 'soon' }
  const seasonal = products.filter((p) => p.availability !== 'discontinued')
  const soldOut = seasonal.length > 0 && seasonal.every((p) => p.availability === 'soldout')
  if (closed || soldOut) return { ...base, state: 'full', closed }
  return { ...base, state: 'open' }
}

// A seasonal product is on the menu from the day its pre-orders open to the last pickup day; the rest of the year only
// its season's own page shows it (« De retour en … »), and it comes back by itself once the shop sets the new dates
// (Studio › Boutique & heures). No season, or a season without dates: always on the menu.
const seasonOf = (product, now) => seasonState(product?.season && typeof product.season === 'object' ? product.season : null, { now })
export const onMenu = (product, now = new Date()) => !['soon', 'over'].includes(seasonOf(product, now).state)

// While a product's pre-orders are not open, its season's own line, in the words of its season's page: « Précommandes
// terminées depuis le 18 décembre » until the last pickup day, « De retour en novembre 2027 » after it, « Les
// précommandes ouvrent le 2 novembre 2027 » once the shop has set the new dates. It takes the place of the lead time and
// of the phone button, and keeps the product out of the calculator and of the home carousel. Null otherwise.
export function seasonLine(product, locale = 'fr', now = new Date()) {
  const st = seasonOf(product, now)
  const s = t(locale).season
  if (st.state === 'soon') return `${s.opensOn} ${longDate(st.opens, locale)}`
  if (st.state === 'over') return s.over(monthYear(st.back, locale))
  // The year goes: this line shows for a few days only.
  return st.closed ? `${s.closedOn} ${longDate(st.closes, locale).replace(/,?\s(?:de\s)?\d{4}$/, '')}` : null
}

// « Au comptoir, selon la vitrine du jour », in place of the lead time: an everyday piece of the display case (not sold
// online, no season, one serving a size), or a product whose pre-orders are not open but that is in today's case.
export function atCounter(product = {}, now = new Date()) {
  if (seasonLine(product, 'fr', now)) return Boolean(product.vitrine)
  const sizes = product.variants || []
  return !product.onlineOrderable && !product.season && sizes.length > 0 && sizes.every((v) => servings(v) === 1)
}

// « novembre 2027 » / "November 2027"
export function monthYear(date, locale = 'fr') {
  if (!valid(date)) return ''
  const tag = locale === 'en' ? 'en-CA' : locale === 'es' ? 'es' : 'fr-CA'
  return new Intl.DateTimeFormat(tag, { month: 'long', year: 'numeric', timeZone: 'America/Toronto' }).format(date)
}

// Badge for one engine state (productOfferState in lib/ordering/availability.js, 06 k): the card, the product
// page and the Offer JSON-LD read the same answer. « Disponible dès … » only when it can really be booked online;
// « En boutique seulement » only while online ordering is on (otherwise every product would say it).
// `season` (seasonLine): said in place of any date to order for; only « Épuisé » comes before it.
export function offerBadge(state, { orderingEnabled = false, season = null } = {}) {
  if (season && state?.state !== 'epuise_du_jour') return { tone: 'later', text: season }
  if (!state?.label) return null
  switch (state.state) {
    case 'epuise_du_jour':
      return { tone: 'soldout', text: state.label }
    case 'retour_saison':
    case 'nouveaute':
      return { tone: 'later', text: state.label }
    case 'disponible':
      if (state.orderable) return { tone: 'ready', text: state.label }
      if (state.missing?.length) return { tone: 'later', text: state.label }
      if (state.reason === 'not_online' && orderingEnabled) return { tone: 'instore', text: state.label }
      return null
    default:
      return null
  }
}
