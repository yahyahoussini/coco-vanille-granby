// « À faire » (todo.js) and the order lists it opens: an order nobody picked up stays in sight until someone acts, and a
// new one is found whatever its pickup day.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { todoCards } from '../../../src/lib/studio/todo.js'
import { leftOrders, ordersReceived, byDay } from '../../../src/lib/studio/orders.js'

const shop = { hours: [{ day: 'Wednesday', opens: '08:30', closes: '17:30' }, { day: 'Thursday', opens: '08:30', closes: '17:30' }] }
const at = (day, hhmm) => new Date(`${day}T${hhmm}:00-05:00`)
const order = (number, day, status, start = '10:00') => ({ id: number, number, status, source: 'web', pickupDate: `${day}T17:00:00.000Z`, pickupWindowStart: start, pickupWindowEnd: '10:30', customer: { firstName: 'Julie' } })

// A fake database: the orders whose pickup day and status match; nothing in the other collections.
function ctx(orders = [], { fresh = 0 } = {}) {
  const seen = []
  const find = async ({ collection, where }) => {
    if (collection !== 'orders') return { docs: [], totalDocs: 0 }
    seen.push(where)
    const and = where.and || []
    const from = and.find((w) => w.pickupDate?.greater_than_equal)?.pickupDate.greater_than_equal
    const to = and.find((w) => w.pickupDate?.less_than)?.pickupDate.less_than
    const statuses = and.find((w) => w.status?.in)?.status.in
    return { docs: from ? orders.filter((o) => o.pickupDate >= from && o.pickupDate < to && statuses.includes(o.status)) : [] }
  }
  return { user: { id: 1, role: 'comptoir' }, as: {}, seen, payload: { find, count: async ({ collection }) => ({ totalDocs: collection === 'orders' ? fresh : 0 }) } }
}
const unpicked = async (c, now, todayOrders = []) => (await todoCards(c, { now, shop, todayOrders, photoToday: true })).find((x) => x.key === 'unpicked')

test('an order nobody came for is said the next morning and the days after, not only at closing time', async () => {
  const c = ctx([order(1001, '2026-12-23', 'not_picked_up'), order(1002, '2026-12-23', 'picked_up'), order(1003, '2026-12-01', 'not_picked_up')])
  const card = await unpicked(c, at('2026-12-24', '09:00'))
  assert.equal(card.title, '1 commande non récupérée')
  assert.equal(card.href, '/commandes/?onglet=aujourdhui#non-recuperees')
  assert.equal(await unpicked(ctx(), at('2026-12-24', '09:00')), undefined)
})

test('today’s count once the shop has closed, already marked « Non récupérée » or not', async () => {
  const today = [order(1001, '2026-12-23', 'not_picked_up'), order(1002, '2026-12-23', 'ready'), order(1003, '2026-12-23', 'picked_up')]
  assert.equal(await unpicked(ctx(), at('2026-12-23', '16:00'), today), undefined)
  assert.equal((await unpicked(ctx(), at('2026-12-23', '18:00'), today)).title, '2 commandes non récupérées')
})

test('a day closed after an order was made: the customer to call is on the first screen', async () => {
  const orders = [order(1001, '2026-12-24', 'paid'), order(1002, '2026-12-30', 'paid')]
  const card = async (s) => (await todoCards(ctx(orders), { now: at('2026-12-23', '09:00'), shop: { ...shop, ...s }, photoToday: true })).find((x) => x.key === 'move')
  assert.equal(await card({}), undefined)
  const one = await card({ specialDays: [{ date: '2026-12-24T12:00:00.000Z', state: 'closed' }] })
  assert.deepEqual([one.title, one.href], ['1 client à appeler', '/boutique/#a-appeler'])
})

test('the list goes back 14 days, by day then by time, with the orders of a day the shop closed (still « confirmée »)', async () => {
  const c = ctx([order(3, '2026-12-22', 'paid', '14:00'), order(2, '2026-12-22', 'ready', '09:00'), order(1, '2026-12-19', 'not_picked_up'), order(4, '2026-12-23', 'paid'), order(5, '2026-12-08', 'paid')])
  assert.deepEqual((await leftOrders(c, '2026-12-23')).map((o) => o.number), [1, 2, 3])
  assert.deepEqual(byDay([order(8, '2027-01-08', 'paid', '09:00'), order(7, '2027-01-02', 'paid', '15:00'), order(6, '2027-01-02', 'paid', null)]).map((o) => o.number), [7, 6, 8])
})

test('« commandes reçues depuis hier » opens the list of those orders, not today’s pickups', async () => {
  const c = ctx([], { fresh: 2 })
  const card = (await todoCards(c, { now: at('2026-12-23', '09:00'), shop, photoToday: true })).find((x) => x.key === 'fresh')
  assert.deepEqual([card.title, card.href], ['2 commandes reçues sur le site depuis hier', '/commandes/?recues=1'])
  await ordersReceived(c, at('2026-12-22', '09:00'))
  assert.deepEqual(c.seen.at(-1).and[1], { createdAt: { greater_than_equal: '2026-12-22T14:00:00.000Z' } })
})
