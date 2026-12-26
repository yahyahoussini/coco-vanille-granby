// Pure template logic: portions, price per serving, calculator matching, seasonal state, hours summary.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { servings, servingsCount, portionsText, inchesText, perPortionText, fromPriceCents, firstSentence, leadTimeText, parseGuests, matchSizes, onMenu, seasonState, seasonLine, atCounter, monthYear, offerBadge } from '../../src/components/site/offer.js'
import { productOfferState } from '../../src/lib/ordering/availability.js'
import { productNode } from '../../src/lib/schema.js'
import { shop, pools, cake, local } from './ordering/fixtures.js'
import { hoursSummary } from '../../src/components/site/hours.js'
import { PASTRIES, pastryRecord } from '../../src/seed/price-list-2026-12-07.js'

const nb = (s) => s.replace(/ | /g, ' ')

describe('sizes and prices', () => {
  test('servings use the top of the range; nothing when the owner gave nothing', () => {
    assert.equal(servings({ portionsMin: 12, portionsMax: 16 }), 16)
    assert.equal(servings({ portionsMin: 8 }), 8)
    assert.equal(servings({}), null)
    assert.equal(servings({ portionsMin: 0 }), null)
  })

  test('a card keeps the first sentence of a summary', () => {
    assert.equal(firstSentence('Un gâteau rond à la crème. Un gâteau sur commande, à récupérer au 3, rue Court.'), 'Un gâteau rond à la crème.')
    assert.equal(firstSentence('Une part de tarte. À la Pâtisserie Coco Vanille, à Granby.'), 'Une part de tarte.')
    assert.equal(firstSentence('À récupérer au 3, rue Court, à Granby.'), 'À récupérer au 3, rue Court, à Granby.')
    assert.equal(firstSentence('Sans point final'), 'Sans point final')
    assert.equal(firstSentence(), '')
  })

  test('portions and inches read the Québec way', () => {
    assert.equal(portionsText({ portionsMin: 12, portionsMax: 16 }, 'fr'), '12 à 16')
    assert.equal(portionsText({ portionsMin: 12, portionsMax: 16 }, 'en'), '12–16')
    assert.equal(portionsText({}, 'fr'), null)
    assert.equal(inchesText(8, 'fr'), '8 po (20 cm)')
    assert.equal(inchesText(8, 'en'), '8-inch (20 cm)')
  })

  test('price per serving only when both the price and the servings exist', () => {
    assert.equal(perPortionText({ priceCents: 4800 }, 'fr'), null)
    assert.equal(perPortionText({ portionsMin: 12 }, 'fr'), null)
    assert.equal(nb(perPortionText({ priceCents: 4800, portionsMin: 12 }, 'fr')), '4,00 $')
    assert.equal(nb(perPortionText({ priceCents: 4800, portionsMin: 12, portionsMax: 16 }, 'fr')), '3,00 $ à 4,00 $')
    assert.equal(perPortionText({ priceCents: 4800, portionsMin: 12, portionsMax: 16 }, 'en'), '$3.00–$4.00')
  })

  test('the "from" price is the lowest real price', () => {
    assert.equal(fromPriceCents({ variants: [{ priceCents: 5200 }, { priceCents: 4800 }, {}] }), 4800)
    assert.equal(fromPriceCents({ variants: [{ label: 'Format standard' }] }), null)
  })

  test('lead time: hours under two days, then days; 0 means not set', () => {
    assert.equal(leadTimeText(24, 'fr'), '24 h')
    assert.equal(leadTimeText(72, 'fr'), '3 jours')
    assert.equal(leadTimeText(72, 'en'), '3 days')
    assert.equal(leadTimeText(0, 'fr'), null)
  })
})

describe('calculator', () => {
  const cakes = [
    { id: 'a', title: 'Gâteau aux framboises', variants: [{ label: '6 po', portionsMin: 6, portionsMax: 8, priceCents: 3500 }, { label: '8 po', portionsMin: 12, portionsMax: 16, priceCents: 4800 }] },
    { id: 'b', title: 'Shortcake aux fraises', variants: [{ label: '10 po', portionsMin: 20, portionsMax: 24, priceCents: 6900 }, { label: 'sans portions' }] },
  ]

  test('?invites=N is parsed strictly', () => {
    assert.equal(parseGuests('20'), 20)
    assert.equal(parseGuests(['30']), 30)
    assert.equal(parseGuests(''), null)
    assert.equal(parseGuests('0'), null)
    assert.equal(parseGuests('2.5'), null)
    assert.equal(parseGuests('abc'), null)
    assert.equal(parseGuests('1001'), null)
  })

  test('sizes that feed the guests, smallest first', () => {
    const { known, matches, largest } = matchSizes(cakes, 14)
    assert.equal(known, 3)
    assert.equal(largest, 20)
    // « 12 à 16 portions » is not promised to 14 guests: the size shown gives at least that number.
    assert.deepEqual(matches.map((m) => m.variant.label), ['10 po'])
    assert.deepEqual(matchSizes(cakes, 12).matches.map((m) => m.variant.label), ['8 po', '10 po'])
  })

  test('pieces and breads are not servings', () => {
    assert.equal(servingsCount({ label: '48 pièces' }, { productionCategory: 'patisseries' }), false)
    assert.equal(servingsCount({ label: '48 pieces' }), false)
    assert.equal(servingsCount({ label: 'À l’unité' }, { productionCategory: 'pains' }), false)
    assert.equal(servingsCount({ label: 'À l’unité' }, { productionCategory: 'viennoiseries' }), true)
  })

  test('no size is big enough → empty matches, largest known', () => {
    const { matches, largest } = matchSizes(cakes, 40)
    assert.equal(matches.length, 0)
    assert.equal(largest, 20)
  })

  test('no servings published → known is 0 (the template shows a marker)', () => {
    assert.equal(matchSizes([{ variants: [{ label: 'Format standard' }] }], 10).known, 0)
  })
})

describe('seasonal state machine', () => {
  const season = {
    preorderOpensAt: '2026-11-01T13:00:00.000Z',
    preorderClosesAt: '2026-12-20T05:00:00.000Z',
    pickupDates: [{ date: '2026-12-23T05:00:00.000Z' }, { date: '2026-12-24T05:00:00.000Z' }],
  }
  const at = (iso) => ({ now: new Date(iso) })

  test('no season or no dates → unknown (marker)', () => {
    assert.equal(seasonState(null).state, 'unknown')
    assert.equal(seasonState({ pickupDates: [] }).state, 'unknown')
  })

  test('Bientôt → Précommandes ouvertes → Complet → De retour en …', () => {
    assert.equal(seasonState(season, at('2026-10-26T12:00:00Z')).state, 'soon')
    assert.equal(seasonState(season, at('2026-11-15T12:00:00Z')).state, 'open')
    assert.equal(seasonState(season, at('2026-12-21T12:00:00Z')).state, 'full')
    const over = seasonState(season, at('2026-12-26T12:00:00Z'))
    assert.equal(over.state, 'over')
    assert.equal(monthYear(over.back, 'fr'), 'novembre 2027')
  })

  test('pre-orders over is not sold out, and the last pickup day counts until midnight in Granby', () => {
    assert.equal(seasonState(season, at('2026-12-21T12:00:00Z')).closed, true)
    const soldOut = seasonState(season, { ...at('2026-11-15T12:00:00Z'), products: [{ availability: 'soldout' }] })
    assert.deepEqual([soldOut.state, soldOut.closed], ['full', false])
    assert.equal(seasonState(season, at('2026-12-25T04:30:00Z')).state, 'full') // December 24, 23 h 30
    // A pickup day already past is not listed any more; today’s is.
    const days = (iso) => seasonState(season, at(iso)).left.map((d) => d.toISOString().slice(0, 10))
    const all = season.pickupDates.map((p) => p.date.slice(0, 10)).sort()
    assert.deepEqual(days('2026-11-15T12:00:00Z'), all)
    assert.deepEqual(days(`${all.at(-1)}T22:00:00Z`), [all.at(-1)])
    assert.equal(seasonState(season, at('2026-12-25T05:30:00Z')).state, 'over') // December 25, 0 h 30
  })

  test('on the menu from the day pre-orders open to the last pickup day, then off by itself; no season: always', () => {
    const on = (iso, s) => onMenu({ season: s }, new Date(iso))
    assert.deepEqual(['2026-10-26T12:00:00Z', '2026-11-15T12:00:00Z', '2026-12-21T12:00:00Z', '2026-12-24T23:00:00Z', '2026-12-26T12:00:00Z'].map((iso) => on(iso, season)), [false, true, true, true, false])
    // The shop's dates for the next year bring it back.
    const next = { preorderOpensAt: '2027-11-02T05:00:00.000Z', preorderClosesAt: '2027-12-18T04:59:59.000Z', pickupDates: [{ date: '2027-12-23T05:00:00.000Z' }] }
    assert.deepEqual([on('2027-10-01T12:00:00Z', next), on('2027-11-20T12:00:00Z', next)], [false, true])
    for (const s of [null, undefined, 3, { pickupDates: [] }]) assert.equal(on('2026-07-01T12:00:00Z', s), true)
  })

  test('every season product sold out while open → Complet', () => {
    const products = [{ availability: 'soldout' }, { availability: 'soldout' }]
    assert.equal(seasonState(season, { ...at('2026-11-15T12:00:00Z'), products }).state, 'full')
  })
})

describe('pre-orders not open: the season’s line in place of the lead time and of the phone button', () => {
  const season = {
    preorderOpensAt: '2026-11-03T12:00:00.000Z',
    preorderClosesAt: '2026-12-19T04:59:00.000Z', // December 18, 23 h 59 in Granby
    pickupDates: [{ date: '2026-12-19T12:00:00.000Z' }, { date: '2026-12-24T12:00:00.000Z' }],
  }
  const says = (iso, locale = 'fr', s = season) => seasonLine({ season: s }, locale, new Date(iso))

  test('open: no line; closed: since which day, until the last pickup day; then when it comes back', () => {
    assert.equal(says('2026-12-19T04:00:00Z'), null)
    assert.equal(says('2026-12-23T15:00:00Z'), 'Précommandes terminées depuis le 18 décembre')
    assert.equal(says('2026-12-23T15:00:00Z', 'en'), 'Pre-orders closed on December 18')
    assert.equal(says('2026-12-23T15:00:00Z', 'es'), 'Reservas cerradas desde el 18 de diciembre')
    assert.equal(says('2026-12-25T04:30:00Z'), 'Précommandes terminées depuis le 18 décembre') // December 24, 23 h 30
    assert.equal(says('2026-12-25T15:00:00Z'), 'De retour en novembre 2027')
    assert.equal(says('2026-12-25T15:00:00Z', 'en'), 'Back in November 2027')
    assert.equal(says('2026-12-23T15:00:00Z', 'fr', { ...season, preorderClosesAt: '2026-12-02T04:59:00.000Z' }), 'Précommandes terminées depuis le 1er décembre')
  })

  test('the shop’s dates for the next year announce the opening, then the line goes by itself', () => {
    const next = { preorderOpensAt: '2027-11-02T04:00:00.000Z', preorderClosesAt: '2027-12-18T04:59:00.000Z', pickupDates: [{ date: '2027-12-23T12:00:00.000Z' }] }
    assert.equal(says('2027-10-01T15:00:00Z', 'fr', next), 'Les précommandes ouvrent le 2 novembre 2027')
    assert.equal(says('2027-10-01T15:00:00Z', 'en', next), 'Pre-orders open on November 2, 2027')
    assert.equal(says('2027-11-20T15:00:00Z', 'fr', next), null)
  })

  test('no season, a season without dates or not loaded: no line', () => {
    for (const s of [null, undefined, 3, { pickupDates: [] }]) assert.equal(seasonLine({ season: s }, 'fr', new Date('2026-12-23T15:00:00Z')), null)
  })

  test('the badge says that line, never a day to order for; « Épuisé » comes first', () => {
    const badge = (product, iso) => {
      const now = new Date(iso)
      const state = productOfferState(cake({ season, ...product }), shop(), now, { pools: pools() })
      assert.equal(state.orderable, false)
      return offerBadge(state, { orderingEnabled: true, season: seasonLine({ season }, 'fr', now) })
    }
    assert.deepEqual(badge({}, '2026-12-23T15:00:00Z'), { tone: 'later', text: 'Précommandes terminées depuis le 18 décembre' })
    assert.deepEqual(badge({}, '2026-10-20T15:00:00Z'), { tone: 'later', text: 'Les précommandes ouvrent le 3 novembre 2026' })
    assert.equal(badge({ availability: 'soldout', soldOutUntil: '2026-12-27T12:00:00.000Z' }, '2026-12-23T15:00:00Z').tone, 'soldout')
  })

  test('its structured data says what the page says: sold out, or at the counter while it is in today’s display case', () => {
    const availability = (product, iso) => {
      const p = cake({ season, ...product })
      const offer = productOfferState(p, shop(), new Date(iso), { pools: pools() })
      return productNode({ product: p, url: 'https://cocovanille.ca/gateaux/buche-au-sapin/', offer }).offers[0].availability.split('/').at(-1)
    }
    assert.equal(availability({}, '2026-12-23T15:00:00Z'), 'SoldOut')
    assert.equal(availability({ vitrine: true }, '2026-12-23T15:00:00Z'), 'InStoreOnly')
    assert.equal(availability({ vitrine: true }, '2026-12-26T15:00:00Z'), 'InStoreOnly')
    assert.equal(availability({ vitrine: true, availability: 'soldout', soldOutUntil: '2026-12-27T12:00:00.000Z' }, '2026-12-23T15:00:00Z'), 'SoldOut')
  })

  test('« Au comptoir, selon la vitrine du jour » too, only while it is in today’s display case', () => {
    const counter = (vitrine, iso) => atCounter({ onlineOrderable: true, season, vitrine }, new Date(iso))
    assert.deepEqual([counter(true, '2026-12-23T15:00:00Z'), counter(true, '2026-12-26T15:00:00Z'), counter(false, '2026-12-23T15:00:00Z')], [true, true, false])
    assert.equal(counter(true, '2026-12-01T15:00:00Z'), false, 'pre-orders open: its lead time counts')
  })
})

describe('a piece of the display case is bought at the counter, without a lead time', () => {
  test('the owner’s pastries sold by the piece; the 48-piece platter keeps its lead time', () => {
    const list = PASTRIES.map((p) => pastryRecord(p, 1).fr)
    assert.equal(list.length, 13)
    assert.deepEqual(list.filter((p) => !atCounter(p)).map((p) => p.slug), ['plateau-de-reception-48-pieces'])
  })

  test('sold online, a size for several, a size without its servings, or a season: the lead time stays', () => {
    const one = { label: 'À l’unité', portionsMin: 1, portionsMax: 1 }
    assert.equal(atCounter({ onlineOrderable: false, season: null, variants: [one] }), true)
    assert.equal(atCounter({ onlineOrderable: true, season: null, variants: [one] }), false)
    assert.equal(atCounter({ onlineOrderable: false, variants: [one, { label: 'Boîte de 6', portionsMin: 6 }] }), false)
    assert.equal(atCounter({ onlineOrderable: false, variants: [{ label: 'Format standard' }] }), false)
    assert.equal(atCounter({ onlineOrderable: false, variants: [] }), false)
    assert.equal(atCounter({ onlineOrderable: false, season: 3, variants: [one] }), false)
  })
})

describe('availability badge and Offer from the ordering engine (06 k)', () => {
  const now = local('2026-10-27', '10:00')
  const url = 'https://cocovanillegranby.com/gateaux/gateau-aux-framboises/'
  const both = (product, sh = shop(), opts = { pools: pools() }) => {
    const state = productOfferState(product, sh, now, opts)
    return { badge: offerBadge(state, { orderingEnabled: Boolean(sh.ordering?.enabled) }), offer: productNode({ product, url, offer: state }).offers[0] }
  }

  test('bookable online → « Disponible dès … » and InStock', () => {
    const { badge, offer } = both(cake())
    assert.deepEqual(badge, { tone: 'ready', text: 'Disponible dès jeudi 29 oct.' })
    assert.equal(offer.availability, 'https://schema.org/InStock')
    assert.equal(offer.availabilityStarts, undefined)
  })

  test('BackOrder and PreOrder carry their date on the badge and in availabilityStarts', () => {
    const back = both(cake({ availability: 'backorder', availabilityDate: '2026-12-19T12:00:00.000Z', everSold: true }))
    assert.deepEqual(back.badge, { tone: 'later', text: 'De retour le samedi 19 déc.' })
    assert.deepEqual([back.offer.availability, back.offer.availabilityStarts], ['https://schema.org/BackOrder', '2026-12-19'])
    const fresh = both(cake({ availability: 'preorder', availabilityDate: '2026-12-19T12:00:00.000Z' }))
    assert.equal(fresh.badge.text, 'Précommande · disponible dès le samedi 19 déc.')
    assert.deepEqual([fresh.offer.availability, fresh.offer.availabilityStarts], ['https://schema.org/PreOrder', '2026-12-19'])
  })

  test('a dated state without its date asks for it and never dates the Offer', () => {
    const { badge, offer } = both(cake({ availability: 'backorder', everSold: true }))
    assert.equal(badge.tone, 'later')
    assert.match(badge.text, /^\[\[FACT NEEDED: date de retour/)
    assert.equal(offer.availabilityStarts, undefined)
  })

  test('« Épuisé » → SoldOut, the badge says until when', () => {
    const { badge, offer } = both(cake({ availability: 'soldout', soldOutUntil: '2026-10-29T12:00:00.000Z' }))
    assert.deepEqual(badge, { tone: 'soldout', text: 'Épuisé · De retour le jeudi 29 oct.' })
    assert.equal(offer.availability, 'https://schema.org/SoldOut')
  })

  test('the capacity pools decide: a full pool gives no « Disponible dès », a missing pool asks for it', () => {
    assert.equal(offerBadge(productOfferState(cake(), shop(), now, { pools: pools({ gateaux: { defaultPerDay: 0 } }) })), null)
    assert.match(offerBadge(productOfferState(cake(), shop(), now, { pools: [] })).text, /^\[\[FACT NEEDED: capacité de production/)
  })

  test('« En boutique seulement » only while online ordering is on; nothing when it is off', () => {
    const state = productOfferState(cake({ onlineOrderable: false }), shop(), now)
    assert.deepEqual(offerBadge(state, { orderingEnabled: true }), { tone: 'instore', text: 'En boutique seulement' })
    assert.equal(offerBadge(state, { orderingEnabled: false }), null)
    assert.equal(offerBadge(productOfferState(cake(), shop({ ordering: { enabled: false } }), now, { pools: pools() })), null)
  })

  test('missing hours with ordering on → the marker shows (owner to-do), the Offer stays InStock', () => {
    const { badge, offer } = both(cake(), shop({ hours: [] }))
    assert.match(badge.text, /\[\[FACT NEEDED: heures/)
    assert.equal(offer.availability, 'https://schema.org/InStock')
  })
})

describe('hours summary', () => {
  const hours = [
    ['Wednesday', '08:30', '17:30'],
    ['Thursday', '08:30', '17:30'],
    ['Friday', '08:30', '17:30'],
    ['Saturday', '08:30', '17:30'],
    ['Sunday', '09:00', '17:00'],
  ].map(([day, opens, closes]) => ({ day, opens, closes }))

  test('groups consecutive days with the same hours', () => {
    assert.equal(hoursSummary(hours, 'fr'), 'du mercredi au samedi de 8 h 30 à 17 h 30, et le dimanche de 9 h à 17 h')
    assert.equal(hoursSummary(hours, 'en'), 'Wednesday to Saturday from 8:30 a.m. to 5:30 p.m., and Sunday from 9 a.m. to 5 p.m.')
  })

  test('a closed day breaks a group; empty hours → null', () => {
    const gap = hours.filter((h) => h.day !== 'Friday')
    assert.equal(hoursSummary(gap, 'fr'), 'du mercredi au jeudi de 8 h 30 à 17 h 30, le samedi de 8 h 30 à 17 h 30, et le dimanche de 9 h à 17 h')
    assert.equal(hoursSummary([], 'fr'), null)
  })
})
