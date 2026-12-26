// lib/schema: JSON-LD only from real values (no markers, no empty fields) and no self-serving review stars.
import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import { BAKERY_ID, WEBSITE_ID, bakeryNode, websiteNode, webPageNode, breadcrumbNode, productNode, blogPostingNode, graph } from '../../src/lib/schema.js'
import { marker, MARKER_RE } from '../../src/lib/facts.js'
import { SITE_ORIGIN } from '../../src/lib/routes.js'
import { HOURS } from '../../src/seed/content.js'

// Collects every problem a crawler would see: undefined/null/'' values, markers, empty arrays/objects.
function problems(value, path = '$') {
  if (value === undefined || value === null || value === '') return [`${path} is empty`]
  if (typeof value === 'string') return MARKER_RE.test(value) ? [`${path} holds a marker`] : []
  if (typeof value === 'number') return Number.isFinite(value) ? [] : [`${path} is not a finite number`]
  if (Array.isArray(value)) {
    if (!value.length) return [`${path} is an empty array`]
    return value.flatMap((v, i) => problems(v, `${path}[${i}]`))
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value)
    if (!entries.length) return [`${path} is an empty object`]
    return entries.flatMap(([k, v]) => problems(v, `${path}.${k}`))
  }
  return []
}

const keysDeep = (value) =>
  value && typeof value === 'object' ? Object.entries(value).flatMap(([k, v]) => [k, ...keysDeep(v)]) : []

// Seed-like data (research/01, src/seed/index.js) with the fields the owner has not supplied yet.
const business = {
  name: 'Pâtisserie Coco Vanille',
  alternateName: ['Pâtisserie Cocovanille'],
  categorySentence: 'Pâtisserie Coco Vanille est une pâtisserie-boulangerie du centre-ville de Granby.',
  phone: '+14503727177',
  email: '',
  priceRange: marker('gamme de prix'),
  address: { street: '3, rue Court', city: 'Granby', region: 'QC', postalCode: 'J2G 4Y6', country: 'CA' },
  geo: { lat: 45.3995807, lng: -72.7250821 },
  google: { cid: '10789122976114705165' },
  sameAs: [
    { url: 'https://www.facebook.com/PatisserieCocoVanille/', verified: true },
    { url: 'https://www.instagram.com/coco_vanillegranby/', verified: false },
  ],
  languagesServed: ['fr'],
}

describe('bakeryNode', () => {
  test('is a Bakery with the stable site-wide @id', () => {
    const node = bakeryNode(business, { hours: [] }, 'fr')
    assert.equal(node['@type'], 'Bakery')
    assert.equal(node['@id'], `${SITE_ORIGIN}/#bakery`)
    assert.equal(BAKERY_ID, 'https://cocovanille.ca/#bakery')
  })

  test('emits no missing value once cleaned by graph()', () => {
    const out = graph([bakeryNode(business, { hours: [] }, 'fr')])
    assert.deepEqual(problems(out), [])
    const bakery = out['@graph'][0]
    assert.equal(bakery.priceRange, undefined, 'marker dropped')
    assert.equal(bakery.email, undefined, 'empty email dropped')
    assert.equal(bakery.openingHoursSpecification, undefined, 'no hours → no hours node')
  })

  test('works with no data at all (fresh database)', () => {
    const out = graph([bakeryNode(undefined, undefined, 'en'), websiteNode()])
    assert.deepEqual(problems(out), [])
    const bakery = out['@graph'].find((n) => n['@type'] === 'Bakery')
    assert.equal(bakery['@id'], BAKERY_ID)
  })

  test('an address made only of @type is removed', () => {
    const bakery = graph([bakeryNode(undefined, undefined, 'fr')])['@graph'][0]
    assert.equal(bakery.address, undefined)
  })

  test('only verified sameAs profiles are listed', () => {
    const node = graph([bakeryNode(business, {}, 'fr')])['@graph'][0]
    assert.deepEqual(node.sameAs, ['https://www.facebook.com/PatisserieCocoVanille/'])
  })

  test('hours become OpeningHoursSpecification only when present', () => {
    const shop = { hours: [{ day: 'Wednesday', opens: '08:00', closes: '17:00' }] }
    const node = graph([bakeryNode(business, shop, 'fr')])['@graph'][0]
    assert.deepEqual(node.openingHoursSpecification, [{ '@type': 'OpeningHoursSpecification', dayOfWeek: 'Wednesday', opens: '08:00', closes: '17:00' }])
  })

  test('never emits aggregateRating or review, even when the data holds ratings', () => {
    const rated = { ...business, aggregateRating: { ratingValue: 4.8, reviewCount: 120 }, review: [{ reviewBody: 'Super' }], rating: 4.8 }
    const out = graph([bakeryNode(rated, {}, 'fr'), websiteNode(), webPageNode({ url: `${SITE_ORIGIN}/`, name: 'Accueil', locale: 'fr' })])
    const keys = keysDeep(out)
    assert.ok(!keys.includes('aggregateRating'), 'aggregateRating emitted')
    assert.ok(!keys.includes('review'), 'review emitted')
    assert.ok(!keys.includes('reviewRating'), 'reviewRating emitted')
  })

  test('map link and geo only from real values', () => {
    const node = graph([bakeryNode({ ...business, google: {}, geo: {} }, {}, 'fr')])['@graph'][0]
    assert.equal(node.hasMap, undefined)
    assert.equal(node.geo, undefined)
  })
})

describe('page nodes', () => {
  test('WebSite and WebPage link to the bakery', () => {
    const page = webPageNode({ url: `${SITE_ORIGIN}/carte/`, name: 'Carte', locale: 'fr', description: marker('description') })
    const out = graph([websiteNode(), page])
    assert.deepEqual(problems(out), [])
    const [site, web] = out['@graph']
    assert.equal(site['@id'], WEBSITE_ID)
    assert.deepEqual(site.publisher, { '@id': BAKERY_ID })
    assert.equal(web['@id'], `${SITE_ORIGIN}/carte/#webpage`)
    assert.equal(web.inLanguage, 'fr-CA')
    assert.equal(web.description, undefined, 'marker description dropped')
  })

  test('breadcrumb needs two crumbs', () => {
    assert.equal(breadcrumbNode(`${SITE_ORIGIN}/`, [{ name: 'Accueil', url: `${SITE_ORIGIN}/` }]), undefined)
    const crumb = breadcrumbNode(`${SITE_ORIGIN}/carte/`, [
      { name: 'Accueil', url: `${SITE_ORIGIN}/` },
      { name: 'Carte', url: `${SITE_ORIGIN}/carte/` },
    ])
    assert.equal(crumb.itemListElement.length, 2)
    assert.equal(crumb.itemListElement[1].position, 2)
  })

  test('graph drops falsy nodes', () => {
    const out = graph([websiteNode(), undefined, null, false])
    assert.equal(out['@graph'].length, 1)
    assert.equal(out['@context'], 'https://schema.org')
  })
})

describe('productNode', () => {
  const url = `${SITE_ORIGIN}/gateaux/gateau-aux-framboises/`

  test('no confirmed price → a MenuItem, never a Product without its offer (Google calls it invalid)', () => {
    const product = { title: 'Gâteau aux framboises', summary: 'Un gâteau rond.', availability: 'instock' }
    const said = { '@type': 'MenuItem', '@id': `${url}#product`, name: 'Gâteau aux framboises', description: 'Un gâteau rond.', url }
    const node = (over, imageUrls) => graph([productNode({ product: { ...product, ...over }, url, imageUrls })])['@graph'][0]
    assert.deepEqual(node({ variants: [{ label: 'Format standard' }] }), said)
    // An indicative price is on the page only.
    assert.deepEqual(node({ variants: [{ label: '8 po', priceCents: 4800 }], priceEstimated: true }), said)
    assert.deepEqual(node({ variants: [] }, [`${SITE_ORIGIN}/media/gateau.avif`]).image, [`${SITE_ORIGIN}/media/gateau.avif`])
    const priced = { variants: [{ label: '8 po', priceCents: 4800 }], priceEstimated: false }
    assert.equal(node(priced, [`${SITE_ORIGIN}/media/gateau.avif`])['@type'], 'Product')
    // No photo of its own: Google asks a Product for one, so the price stays with a MenuItem.
    assert.equal(node(priced)['@type'], 'MenuItem')
    assert.equal(node(priced).offers[0].price, '48.00')
  })

  test('the ordering engine’s availability goes into the offer as it is', () => {
    const product = { title: 'Éclair', availability: 'instock', variants: [{ label: 'À l’unité', priceCents: 495 }] }
    const node = productNode({ product, url, offer: { state: 'disponible', reason: 'not_online', schemaAvailability: 'https://schema.org/InStoreOnly' } })
    assert.equal(node.offers[0].availability, 'https://schema.org/InStoreOnly')
    assert.equal(node.offers[0].availabilityStarts, undefined)
  })

  test('real prices become CAD offers sold by the bakery', () => {
    const product = { title: 'Croissant', summary: 'Pur beurre.', availability: 'instock', variants: [{ label: 'Unité', priceCents: 375 }, { label: 'Boîte de 6' }] }
    const node = graph([productNode({ product, url })])['@graph'][0]
    assert.equal(node.offers.length, 1)
    assert.deepEqual(node.offers[0], {
      '@type': 'Offer',
      name: 'Unité',
      price: '3.75',
      priceCurrency: 'CAD',
      availability: 'https://schema.org/InStock',
      url,
      seller: { '@id': BAKERY_ID },
    })
  })

  test('availabilityStarts only for BackOrder / PreOrder', () => {
    const base = { title: 'Bûche', variants: [{ label: '6 portions', priceCents: 4200 }], availabilityDate: '2026-12-01' }
    const back = graph([productNode({ product: { ...base, availability: 'backorder' }, url })])['@graph'][0].offers[0]
    assert.equal(back.availability, 'https://schema.org/BackOrder')
    assert.equal(back.availabilityStarts, '2026-12-01')
    const sold = graph([productNode({ product: { ...base, availability: 'soldout' }, url })])['@graph'][0].offers[0]
    assert.equal(sold.availability, 'https://schema.org/SoldOut')
    assert.equal(sold.availabilityStarts, undefined)
  })

  test('product graph carries no review stars', () => {
    const product = { title: 'Paris-Brest', aggregateRating: { ratingValue: 5 }, variants: [{ label: 'Individuel', priceCents: 650 }] }
    const keys = keysDeep(graph([productNode({ product, url })]))
    assert.ok(!keys.includes('aggregateRating'))
    assert.ok(!keys.includes('review'))
  })
})

describe('seeded facts of 2026-10-27 in the Bakery node', () => {
  // The seed's business record now carries the owner-published mobile number (use not confirmed).
  const seeded = { ...business, mobile: '+14385287818', mobileDisplay: '438-528-7818' }

  test('the seeded hours become one OpeningHoursSpecification per open day, Wednesday to Sunday', () => {
    const node = graph([bakeryNode(seeded, { hours: HOURS }, 'fr')])['@graph'][0]
    assert.deepEqual(problems(node), [])
    assert.deepEqual(
      node.openingHoursSpecification.map((h) => [h.dayOfWeek, h.opens, h.closes]),
      [['Wednesday', '08:30', '17:30'], ['Thursday', '08:30', '17:30'], ['Friday', '08:30', '17:30'], ['Saturday', '08:30', '17:30'], ['Sunday', '09:30', '16:00']],
    )
    assert.ok(!node.openingHoursSpecification.some((h) => ['Monday', 'Tuesday'].includes(h.dayOfWeek)), 'closed days have no row')
  })

  // The cell number books the workshops (the shop's reel of 2026-10-22, research/20b S-19): it is that contact point
  // only, never the shop's main line.
  test('the mobile number is only the workshop contact point: telephone stays the shop line', () => {
    const out = graph([bakeryNode(seeded, { hours: HOURS }, 'fr'), websiteNode()])
    const bakery = out['@graph'][0]
    assert.equal(bakery.telephone, '+14503727177')
    assert.equal(bakery.contactPoint?.telephone, '+14385287818')
    assert.match(bakery.contactPoint?.contactType, /ateliers/)
    assert.doesNotMatch(JSON.stringify({ ...out, '@graph': [{ ...bakery, contactPoint: undefined }, ...out['@graph'].slice(1)] }), /438|5287818/)
  })
})

describe('exceptional closure in the Bakery node (same data as the site banner)', () => {
  const shop = { hours: [{ day: 'Monday', opens: '09:00', closes: '18:00' }], closure: { active: true, reason: 'tempete', until: '2026-10-31T13:00:00.000Z' }, specialDays: [] }
  const now = new Date('2026-10-28T15:00:00.000Z')
  test('one closed day per day until it reopens, regular hours kept', () => {
    const node = graph([bakeryNode(business, shop, 'fr', [{ date: '2026-10-29', state: 'open' }, { date: '2026-12-24', state: 'special', opens: '09:00', closes: '13:00' }], { now })])['@graph'][0]
    const special = node.specialOpeningHoursSpecification
    assert.deepEqual(special.map((d) => [d.validFrom, d.opens, d.closes]), [['2026-10-28', '00:00', '00:00'], ['2026-10-29', '00:00', '00:00'], ['2026-10-30', '00:00', '00:00'], ['2026-12-24', '09:00', '13:00']])
    assert.equal(node.openingHoursSpecification.length, 1)
  })
  test('ended or inactive: nothing added', () => {
    assert.equal(graph([bakeryNode(business, { ...shop, closure: { active: false } }, 'fr', [], { now })])['@graph'][0].specialOpeningHoursSpecification, undefined)
    assert.equal(graph([bakeryNode(business, shop, 'fr', [], { now: new Date('2026-11-01T12:00:00Z') })])['@graph'][0].specialOpeningHoursSpecification, undefined)
  })
})

describe('BlogPosting (Journal post): only what the post page shows', () => {
  const url = `${SITE_ORIGIN}/journal/conserver-des-croissants/`
  const post = {
    h1: 'Comment conserver des croissants',
    category: 'conseils',
    description: 'Une description que la page ne montre pas.',
    sources: [{ label: 'MAPAQ, Thermoguide', url: 'https://www.mapaq.gouv.qc.ca/thermoguide', date: '2026-11-01' }],
  }
  const args = { url, post, locale: 'fr', business: { name: 'Pâtisserie Coco Vanille' }, published: '2026-11-02T06:00:00-05:00', modified: '2026-11-02T06:00:00-05:00', section: 'Conseils' }

  test('author the business, publisher the Bakery, headline the h1, dates with their offset, sources as citations', () => {
    const node = blogPostingNode(args)
    assert.equal(node['@type'], 'BlogPosting')
    assert.equal(node['@id'], `${url}#article`)
    assert.deepEqual(node.mainEntityOfPage, { '@id': `${url}#webpage` })
    assert.deepEqual(node.author, [{ '@type': 'Organization', name: 'Pâtisserie Coco Vanille', url: `${SITE_ORIGIN}/` }])
    assert.deepEqual(node.publisher, { '@id': BAKERY_ID })
    assert.deepEqual(node.isPartOf, { '@id': WEBSITE_ID })
    assert.equal(node.headline, post.h1)
    assert.equal(node.inLanguage, 'fr-CA')
    assert.equal(node.datePublished, '2026-11-02T06:00:00-05:00')
    assert.ok(node.dateModified)
    assert.equal(node.articleSection, 'Conseils')
    assert.deepEqual(node.citation, [{ '@type': 'CreativeWork', name: 'MAPAQ, Thermoguide', url: 'https://www.mapaq.gouv.qc.ca/thermoguide' }])
    for (const key of ['description', 'aggregateRating', 'review']) assert.ok(!(key in node) || node[key] === undefined, key)
  })

  test('an image only for the shop’s own photo, never an illustration', () => {
    assert.equal(graph([blogPostingNode(args)])['@graph'][0].image, undefined)
    assert.deepEqual(blogPostingNode({ ...args, ownImageUrl: `${SITE_ORIGIN}/media/vitrine.avif` }).image, [`${SITE_ORIGIN}/media/vitrine.avif`])
  })

  test('the post graph has no empty value and no marker', () => {
    const out = graph([bakeryNode(business, {}, 'fr'), websiteNode(), webPageNode({ url, name: post.h1, description: post.description, locale: 'fr', datePublished: args.published, dateModified: args.modified }), blogPostingNode(args)])
    assert.deepEqual(problems(out), [])
    assert.doesNotMatch(JSON.stringify(out), MARKER_RE)
  })
})
