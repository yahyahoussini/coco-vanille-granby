// Real dates, from the audit log: when a price was last set (« Prix au … » on /prix/) and when a product's page last
// changed (its own « Mis à jour le … », the sitemap's lastmod). A product's updatedAt says neither: a tap on « en vitrine » or « Épuisé » and the nightly
// emptying of the display case move it too. Pure module (no imports): node --test gives it a stand-in for Payload.

// What the migrations of 2026-12-23 wrote has no entry in the log: the owner's price list carries its own date
// (seed/price-list-2026-12-07.js), and no page of the site is older than the day it opened on cocovanille.ca.
const PRICE_LIST = '2026-12-07T12:00:00.000Z'
const OPENED = '2026-12-23T12:00:00.000Z'

// The Studio actions that set a price, then every one that changes what a product's page says
// (lib/studio/actions/catalog.js; « products.update » is an edit made in « Avancé »).
const PRICE_ACTIONS = ['product.price', 'product.pricesOk', 'product.formats', 'product.create']
const PAGE_ACTIONS = [...PRICE_ACTIONS, 'product.text', 'product.allergens', 'product.photoAdd', 'product.photoRemove', 'products.update']

// The newest entries first, the undone ones left out. A log that cannot be read is an empty one: the public pages stand.
const entries = (payload, actions, limit, entityId) =>
  payload
    .find({
      collection: 'audit-log',
      where: { and: [{ action: { in: actions } }, { undoneAt: { exists: false } }, ...(entityId ? [{ entityId: { equals: entityId } }] : [])] },
      select: { entityId: true, createdAt: true },
      sort: '-createdAt',
      limit,
      depth: 0,
      overrideAccess: true,
    })
    .then((r) => r.docs, () => [])

const latest = (...dates) => dates.filter(Boolean).sort().at(-1)

export async function pricesDate(payload) {
  const [last] = await entries(payload, PRICE_ACTIONS, 1)
  return latest(PRICE_LIST, last?.createdAt)
}

// The date one product's page last changed.
export async function pageDate(payload, product) {
  const [last] = await entries(payload, PAGE_ACTIONS, 1, String(product.id))
  return latest(OPENED, product.createdAt, last?.createdAt)
}

// → (product) => the same date, for a whole list.
export async function pageDates(payload) {
  const found = await entries(payload, PAGE_ACTIONS, 1000)
  const last = new Map(found.reverse().map((e) => [e.entityId, e.createdAt]))
  return (product) => latest(OPENED, product.createdAt, last.get(String(product.id)))
}
