// « Prix au … » (/prix/) and the product pages' lastmod (sitemap): real changes from the audit log, never a tap on
// « en vitrine » or « Épuisé ».
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pricesDate, pageDate, pageDates } from '../../src/lib/product-dates.js'
import { catalogActions } from '../../src/lib/studio/actions/catalog.js'

const PRICE_LIST = '2026-12-07T12:00:00.000Z'
const OPENED = '2026-12-23T12:00:00.000Z'

// A stand-in for Payload: the audit log, filtered and sorted as the query asks.
const log = (entries, asked = []) => ({
  async find({ collection, where, sort, limit }) {
    assert.deepEqual([collection, sort, where.and[1]], ['audit-log', '-createdAt', { undoneAt: { exists: false } }])
    asked.push(...where.and[0].action.in)
    const id = where.and[2]?.entityId.equals
    const docs = entries.filter((e) => where.and[0].action.in.includes(e.action) && !e.undoneAt && (!id || e.entityId === id))
    return { docs: docs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit) }
  },
})
const entry = (action, entityId, createdAt, undoneAt = null) => ({ action, entityId, createdAt, undoneAt })
const unreadable = { find: async () => Promise.reject(new Error('relation "audit_log" does not exist')) }

test('the prices date from the owner’s list until one is set in Studio', async () => {
  assert.equal(await pricesDate(log([])), PRICE_LIST)
  assert.equal(await pricesDate(log([entry('product.price', '4', '2026-11-20T15:00:00.000Z')])), PRICE_LIST)
  for (const action of ['product.price', 'product.pricesOk', 'product.formats', 'product.create']) {
    assert.equal(await pricesDate(log([entry(action, '4', '2027-01-08T15:00:00.000Z'), entry('product.price', '5', '2027-01-05T15:00:00.000Z')])), '2027-01-08T15:00:00.000Z', action)
  }
})

test('the display case, « Épuisé », the words and an undone price leave that date alone', async () => {
  const later = '2027-02-01T15:00:00.000Z'
  const others = ['vitrine.add', 'product.soldout', 'product.restock', 'product.text'].map((action) => entry(action, '4', later))
  assert.equal(await pricesDate(log([...others, entry('product.price', '4', later, later)])), PRICE_LIST)
})

test('a product page dates from its last real change, no earlier than the day the site opened', async () => {
  const dates = await pageDates(log([entry('product.text', '4', '2027-01-08T15:00:00.000Z'), entry('product.price', '4', '2027-01-05T15:00:00.000Z'), entry('product.soldout', '5', '2027-02-01T15:00:00.000Z')]))
  const old = '2026-11-03T12:00:00.000Z'
  assert.equal(dates({ id: 4, createdAt: old, updatedAt: '2027-02-01T08:00:00.000Z' }), '2027-01-08T15:00:00.000Z')
  assert.equal(dates({ id: 5, createdAt: old, updatedAt: '2027-02-01T15:00:00.000Z' }), OPENED)
  assert.equal(dates({ id: 6, createdAt: '2027-03-01T15:00:00.000Z' }), '2027-03-01T15:00:00.000Z')
})

test('the date on a product’s own page is the sitemap’s', async () => {
  const entries = () => log([entry('product.text', '4', '2027-01-08T15:00:00.000Z'), entry('product.photoAdd', '6', '2027-03-08T15:00:00.000Z'), entry('product.soldout', '5', '2027-02-01T15:00:00.000Z')])
  for (const product of [{ id: 4, createdAt: '2026-11-03T15:00:00.000Z' }, { id: 5, createdAt: '2026-11-03T15:00:00.000Z' }, { id: 7, createdAt: '2027-04-01T15:00:00.000Z' }]) {
    assert.equal(await pageDate(entries(), product), (await pageDates(entries()))(product), String(product.id))
  }
  assert.equal(await pageDate(entries(), { id: 4 }), '2027-01-08T15:00:00.000Z')
})

test('a log that cannot be read never breaks a public page', async () => {
  assert.equal(await pageDate(unreadable, { id: 4, createdAt: null }), OPENED)
  assert.equal(await pricesDate(unreadable), PRICE_LIST)
  assert.equal((await pageDates(unreadable))({ id: 4, createdAt: null }), OPENED)
})

test('the actions looked for are the ones Studio writes', async () => {
  const asked = []
  await pageDates(log([], asked))
  // « product.price » is not written any more (« product.formats » replaced it), but old entries keep that name.
  assert.deepEqual(asked.filter((a) => !catalogActions[a]), ['product.price', 'products.update'])
})
