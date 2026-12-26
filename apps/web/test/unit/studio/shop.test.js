// Boutique & heures (16 §3.6, F8–F10): closure plan and effects, textos after the 60 s grace and « Annuler »,
// busy mode, special days, hours validation, capacity ±. Placeholder hours only.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { fakePayload } from '../ordering/fake-payload.js'
import { closurePlan, affectedOrders, ordersToMove, CLOSURE_MARK } from '../../../src/lib/studio/closure.js'
import { perform, undo } from '../../../src/lib/studio/actions/index.js'
import { statusLine, shopBanners } from '../../../src/lib/studio/shop.js'

const hours = ['Thursday', 'Friday', 'Saturday'].map((day) => ({ day, opens: '09:00', closes: day === 'Saturday' ? '15:00' : '16:30' }))
const shop = (over = {}) => ({ hours, specialDays: [], closure: { active: false }, busy: { extraMinutes: 0 }, onlinePause: { active: false }, ...over })
const fri = new Date('2026-10-30T10:00:00-04:00') // Friday 10 h
const owner = { id: 1, role: 'proprietaire', name: 'Proprio', active: true }
// A text service is connected in these tests, except where one says otherwise.
process.env.SMS_PROVIDER = 'twilio'
const lea = { id: 2, role: 'comptoir', name: 'Léa', active: true }
const order = (id, iso, start, extra = {}) => ({ id, number: 1000 + id, status: 'paid', locale: 'fr', customer: { firstName: 'C', phone: `+1514555${String(id).padStart(4, '0')}` }, pickupDate: `${iso}T12:00:00.000Z`, pickupWindowStart: start, pickupWindowEnd: start.replace(/:00$/, ':15'), ...extra })

describe('closure plan', () => {
  test('« Reste de la journée »: closure until the next opening (Saturday 9 h)', () => {
    const p = closurePlan(shop(), 'jour', { now: fri })
    assert.equal(p.mode, 'closure')
    assert.equal(p.until.toISOString(), new Date('2026-10-31T09:00:00-04:00').toISOString())
  })
  test('« Demain »: tomorrow as a closed special day, today stays open; back Thursday', () => {
    const p = closurePlan(shop(), 'demain', { now: fri })
    assert.equal(p.mode, 'special')
    assert.equal(p.firstDay, '2026-10-31')
    assert.equal(p.until.toISOString(), new Date('2026-11-05T09:00:00-05:00').toISOString())
  })
  test('« Jusqu’au… » needs a date, not in the past', () => {
    assert.equal(closurePlan(shop(), 'jusqua', { now: fri }).error, 'date_required')
    assert.equal(closurePlan(shop(), 'jusqua', { now: fri, date: '2026-10-01' }).error, 'date_past')
  })
  test('affected: paid or ready orders of the closed days whose window is still ahead', () => {
    const p = closurePlan(shop(), 'jour', { now: fri })
    const list = [order(1, '2026-10-30', '09:00'), order(2, '2026-10-30', '11:00'), order(3, '2026-10-30', '12:00', { status: 'picked_up' }), order(4, '2026-10-31', '10:00')]
    assert.deepEqual(affectedOrders(list, p, fri).map((o) => o.id), [2])
  })
})

describe('closure action', () => {
  const setup = () =>
    fakePayload({
      globals: { shop: shop(), business: { name: 'Pâtisserie Coco Vanille', phoneDisplay: '450-372-7177' } },
      collections: { orders: [order(1, '2026-10-31', '10:00'), order(2, '2026-10-31', '11:00', { customer: { firstName: 'Sans tel' } }), order(3, '2026-11-05', '10:00')] },
    })

  test('Comptoir cannot close unless the owner allows it', async () => {
    const payload = setup()
    assert.equal((await perform(payload, { user: lea, type: 'shop.closure', input: { reason: 'tempete', duree: 'demain' }, now: fri })).status, 403)
    const allowed = await perform(payload, { user: { ...lea, mayClose: true }, type: 'shop.closure', input: { reason: 'tempete', duree: 'demain' }, now: fri })
    assert.ok(allowed.ok, allowed.message)
  })

  test('T4 storm tomorrow: Saturday closed, texto to the customer with a phone, 60 s grace, « Annuler » restores', async () => {
    const payload = setup()
    const r = await perform(payload, { user: owner, type: 'shop.closure', input: { reason: 'tempete', duree: 'demain' }, now: fri })
    assert.ok(r.ok, r.message)
    const sat = (await payload.findGlobal({ slug: 'shop' })).specialDays.find((d) => d.date.startsWith('2026-10-31'))
    assert.equal(sat.state, 'closed')
    assert.equal(payload.store.messages.length, 1)
    const sms = payload.store.messages[0]
    assert.equal(sms.template, 'closure')
    assert.match(sms.body, /^Coco Vanille : fermé le sam\. 31 oct\. Commande 1001 : appelez le 450-372-7177/)
    assert.ok(new Date(sms.sendAfter).getTime() - fri.getTime() >= 60_000)
    assert.match(r.message, /les textos partent dans 60 s/)
    const u = await undo(payload, { user: owner, id: r.undo.id, now: new Date(fri.getTime() + 30_000) })
    assert.ok(u.ok, u.message)
    assert.equal(payload.store.messages[0].status, 'cancelled')
    assert.equal((await payload.findGlobal({ slug: 'shop' })).specialDays.length, 0)
  })

  test('« Reste de la journée » switches the closure on, the status line says so', async () => {
    const payload = setup()
    const r = await perform(payload, { user: owner, type: 'shop.closure', input: { reason: 'maladie', duree: 'jour' }, now: fri })
    assert.ok(r.ok)
    const s = await payload.findGlobal({ slug: 'shop' })
    assert.equal(s.closure.active, true)
    assert.match(statusLine(s, fri).text, /^Fermeture exceptionnelle jusqu’à demain 9 h/)
    assert.equal(shopBanners(s, fri)[0].action, 'shop.reopen')
  })

  test('no text service yet: nothing is queued; the answer, the history and the log say whom to call', async () => {
    process.env.SMS_PROVIDER = 'log'
    try {
      const payload = setup()
      const r = await perform(payload, { user: owner, type: 'shop.closure', input: { reason: 'tempete', duree: 'demain' }, now: fri })
      assert.ok(r.ok, r.message)
      assert.equal((payload.store.messages || []).length, 0)
      assert.match(r.message, /à appeler : 2 clients \(commandes 1001, 1002\)/)
      assert.doesNotMatch(r.message, /texto/)
      assert.equal(r.data.link.href, '/boutique/#a-appeler')
      assert.deepEqual(payload.store.orders.map((o) => (o.timeline || []).at(-1)?.note), ['Fermeture exceptionnelle (tempête) : client à appeler pour une autre date ou une annulation', 'Fermeture exceptionnelle (tempête) : client à joindre pour une autre date ou une annulation', undefined])
      // The mark stays: the worker never says « Non récupérée » for a day the shop closed.
      assert.equal(payload.store.orders[0].timeline.at(-1).reason, CLOSURE_MARK)
      assert.match(payload.store['audit-log'][0].summary, /\(tempête\), 2 clients à appeler/)
    } finally {
      process.env.SMS_PROVIDER = 'twilio'
    }
  })
})

describe('a closure extended, then « Annuler »', () => {
  test('the first closure comes back and its orders stay on the list to call', async () => {
    const payload = fakePayload({ globals: { shop: shop(), business: {} }, collections: { orders: [order(1, '2026-10-30', '15:00'), order(2, '2026-10-31', '10:00')] } })
    const close = (input) => perform(payload, { user: owner, type: 'shop.closure', input: { reason: 'tempete', ...input }, now: fri })
    const toMove = async () => ordersToMove(payload.store.orders, await payload.findGlobal({ slug: 'shop' }), fri).map((o) => o.number)
    const first = await close({ duree: 'jour' })
    const longer = await close({ duree: 'jusqua', date: '2026-10-31' })
    assert.deepEqual(await toMove(), [1001, 1002])
    assert.match((await undo(payload, { user: owner, id: longer.undo.id, now: fri })).message, /la fermeture précédente reste en place/)
    assert.equal((await payload.findGlobal({ slug: 'shop' })).closure.active, true)
    assert.deepEqual(await toMove(), [1001])
    assert.match((await undo(payload, { user: owner, id: first.undo.id, now: fri })).message, /la boutique reste ouverte/)
    assert.deepEqual(await toMove(), [])
  })
})

describe('the orders to settle after a closure', () => {
  const marked = { timeline: [{ reason: CLOSURE_MARK }] }
  const list = [order(1, '2026-10-30', '11:00', marked), order(2, '2026-10-30', '11:30'), order(3, '2026-10-30', '12:00', { ...marked, status: 'refunded' }), order(4, '2026-10-29', '10:00', marked), order(5, '2026-11-05', '10:00')]
  const numbers = (s, now = fri) => ordersToMove(list, s, now).map((o) => o.number)

  test('the marked ones while the shop is closed, and those of a day past until they are settled', () => {
    assert.deepEqual(numbers(shop({ closure: { active: true, until: new Date('2026-10-31T09:00:00-04:00').toISOString() } })), [1001, 1004])
  })
  test('reopened early: today’s pickups hold again', () => {
    assert.deepEqual(numbers(shop()), [1004])
  })
  test('a day set to « Fermé » in « Jours spéciaux » counts too, though nobody marked its orders', () => {
    assert.deepEqual(numbers(shop({ specialDays: [{ date: '2026-11-05T12:00:00.000Z', state: 'closed' }] })), [1004, 1005])
  })
  test('hours that changed after the order: a pickup the day no longer covers', () => {
    assert.deepEqual(numbers(shop({ specialDays: [{ date: '2026-11-05T12:00:00.000Z', state: 'special', opens: '12:00', closes: '16:00' }] })), [1004, 1005])
    assert.deepEqual(numbers(shop({ specialDays: [{ date: '2026-11-05T12:00:00.000Z', state: 'special', opens: '10:00', closes: '12:00' }] })), [1004])
    // A custom cake has no time of its own: the day closing is what counts.
    const cake = [order(6, '2026-11-05', '10:00', { pickupWindowStart: null, pickupWindowEnd: null })]
    assert.deepEqual(ordersToMove(cake, shop({ hours: hours.filter((h) => h.day !== 'Thursday') }), fri).map((o) => o.number), [1006])
    assert.deepEqual(ordersToMove(cake, shop(), fri), [])
    // No hours at all is not « closed »: the site says « à confirmer », and nobody has to be called.
    assert.deepEqual(numbers(shop({ hours: [] })).filter((n) => [1002, 1005].includes(n)), [])
  })
})

describe('busy mode, special days, hours, capacity', () => {
  test('« Délai allongé +1 h jusqu’à la fermeture » and back', async () => {
    const payload = fakePayload({ globals: { shop: shop() } })
    const r = await perform(payload, { user: lea, type: 'shop.busy', input: { minutes: '60', until: 'fermeture' }, now: fri })
    assert.ok(r.ok, r.message)
    const s = await payload.findGlobal({ slug: 'shop' })
    assert.equal(s.busy.extraMinutes, 60)
    assert.equal(s.busy.until, new Date('2026-10-30T16:30:00-04:00').toISOString())
    assert.match(shopBanners(s, fri)[0].text, /^Délai allongé de 1 h jusqu’à 16 h 30/)
    await undo(payload, { user: lea, id: r.undo.id, now: fri })
    assert.equal((await payload.findGlobal({ slug: 'shop' })).busy.extraMinutes, 0)
  })

  test('a holiday « à confirmer » becomes Fermé with one tap; Comptoir cannot', async () => {
    const payload = fakePayload({ globals: { shop: shop() } })
    assert.equal((await perform(payload, { user: lea, type: 'shop.special', input: { date: '2026-12-25', state: 'closed' }, now: fri })).status, 403)
    const r = await perform(payload, { user: owner, type: 'shop.special', input: { date: '2026-12-25', state: 'closed', label: 'Noël' }, now: fri })
    assert.ok(r.ok)
    assert.deepEqual((await payload.findGlobal({ slug: 'shop' })).specialDays.map((d) => [d.date.slice(0, 10), d.state, d.label]), [['2026-12-25', 'closed', 'Noël']])
  })

  test('a day closed with an order already on it: the answer says whom to call, and « Annuler » undoes it', async () => {
    const payload = fakePayload({ globals: { shop: shop() }, collections: { orders: [order(1, '2026-11-05', '10:00'), order(2, '2026-11-06', '10:00')] } })
    const r = await perform(payload, { user: owner, type: 'shop.special', input: { date: '2026-11-05', state: 'closed' }, now: fri })
    assert.match(r.message, /^jeu\. 5 nov\. : fermé · le site est à jour · à appeler : 1 client \(commande 1001\) · Google/)
    assert.equal(r.data.link.href, '/boutique/#a-appeler')
    assert.ok((await undo(payload, { user: owner, id: r.undo.id, now: fri })).ok)
    assert.deepEqual(ordersToMove(payload.store.orders, await payload.findGlobal({ slug: 'shop' }), fri), [])
    const quiet = await perform(payload, { user: owner, type: 'shop.special', input: { date: '2026-11-07', state: 'closed' }, now: fri })
    assert.doesNotMatch(quiet.message, /appeler/)
    assert.equal(quiet.data?.link, undefined)
  })

  test('« Ajouter un jour ou des vacances »: a whole week in one tap; days already closed are left alone', async () => {
    const noel = { id: 'n', date: '2026-12-25T12:00:00.000Z', state: 'closed', label: 'Noël' }
    const payload = fakePayload({ globals: { shop: shop({ specialDays: [noel] }) }, collections: { orders: [order(1, '2026-12-26', '10:00')] } })
    const send = (input) => perform(payload, { user: owner, type: 'shop.special', input: { label: 'Vacances', state: 'closed', ...input }, now: fri })
    const r = await send({ date: '2026-12-21', to: '2027-01-03' })
    assert.ok(r.ok, r.message)
    assert.match(r.message, /^Du lun\. 21 déc\. au dim\. 3 janv\. : fermé · .*à appeler : 1 client \(commande 1001\)/)
    // Thursday, Friday and Saturday are the open days here.
    const rows = (await payload.findGlobal({ slug: 'shop' })).specialDays.map((d) => `${d.date.slice(0, 10)} ${d.state} ${d.label}`)
    assert.deepEqual(rows, ['2026-12-24 closed Vacances', '2026-12-25 closed Noël', '2026-12-26 closed Vacances', '2026-12-31 closed Vacances', '2027-01-01 closed Vacances', '2027-01-02 closed Vacances'])
    assert.equal((await send({ date: '2026-12-21', to: '2027-01-03' })).code, 'already_closed')
    assert.equal((await send({ date: '2027-01-10', to: '2027-01-03' })).code, 'date')
    assert.equal((await send({ date: '2026-10-01', to: '2026-10-02' })).code, 'date_past')
    assert.equal((await send({ date: '2026-12-21', to: '2027-06-01' })).code, 'date_far')
    // Other hours are for one day: a last day typed before changing one's mind is not used.
    const special = await send({ date: '2027-02-08', to: '2027-02-20', state: 'special', opens: '10:00', closes: '14:00', label: '' })
    assert.ok(special.ok, special.message)
    assert.equal((await payload.findGlobal({ slug: 'shop' })).specialDays.filter((d) => d.date > '2027-02').length, 1)
  })

  test('« Annuler » on a vacation leaves the day a colleague saved meanwhile; no weekly hours yet: every day is closed', async () => {
    const payload = fakePayload({ globals: { shop: shop({ specialDays: [{ id: 'n', date: '2026-12-24T12:00:00.000Z', state: 'special', opens: '09:00', closes: '14:00', label: null }] }) } })
    const send = (user, input) => perform(payload, { user, type: 'shop.special', input: { state: 'closed', ...input }, now: fri })
    const rows = async () => (await payload.findGlobal({ slug: 'shop' })).specialDays.map((d) => `${d.date.slice(0, 10)} ${d.state}`)
    const week = await send(owner, { date: '2026-12-21', to: '2026-12-27' })
    await send({ id: 3, role: 'gerant', name: 'Sam', active: true }, { date: '2027-01-01' })
    assert.deepEqual(await rows(), ['2026-12-24 closed', '2026-12-25 closed', '2026-12-26 closed', '2027-01-01 closed'])
    assert.ok((await undo(payload, { user: owner, id: week.undo.id, now: fri })).ok)
    assert.deepEqual(await rows(), ['2026-12-24 special', '2027-01-01 closed'])
    const none = fakePayload({ globals: { shop: shop({ hours: [] }) } })
    assert.ok((await perform(none, { user: owner, type: 'shop.special', input: { state: 'closed', date: '2027-02-10', to: '2027-02-12' }, now: fri })).ok)
    assert.equal((await none.findGlobal({ slug: 'shop' })).specialDays.length, 3)
  })

  test('new weekly hours: the orders they leave out are named', async () => {
    const payload = fakePayload({ globals: { shop: shop() }, collections: { orders: [order(1, '2026-11-05', '10:00'), order(2, '2026-11-05', '15:00'), order(3, '2026-11-07', '10:00')] } })
    const input = { open_Thursday: 'on', opens_Thursday: '09:00', closes_Thursday: '14:00', open_Friday: 'on', opens_Friday: '09:00', closes_Friday: '16:30' }
    const r = await perform(payload, { user: owner, type: 'shop.hours', input, now: fri })
    assert.match(r.message, /à appeler : 2 clients \(commandes 1002, 1003\)/)
  })

  test('hours: opening must come before closing', async () => {
    const payload = fakePayload({ globals: { shop: shop() } })
    const bad = await perform(payload, { user: owner, type: 'shop.hours', input: { open_Monday: 'on', opens_Monday: '16:00', closes_Monday: '09:00' }, now: fri })
    assert.equal(bad.code, 'hours_invalid')
    const ok = await perform(payload, { user: owner, type: 'shop.hours', input: { open_Monday: 'on', opens_Monday: '08:00', closes_Monday: '12:00' }, now: fri })
    assert.ok(ok.ok)
    assert.deepEqual((await payload.findGlobal({ slug: 'shop' })).hours, [{ day: 'Monday', opens: '08:00', closes: '12:00' }])
  })

  test('capacity ± writes a date override; no default set → refused, never invented', async () => {
    const payload = fakePayload({ collections: { 'capacity-pools': [{ id: 1, productionCategory: 'gateaux', defaultPerDay: 6, overrides: [] }, { id: 2, productionCategory: 'pains', defaultPerDay: null, overrides: [] }] } })
    const r = await perform(payload, { user: owner, type: 'capacity.adjust', input: { category: 'gateaux', date: '2026-10-31', delta: '1' }, now: fri })
    assert.ok(r.ok)
    assert.equal(payload.store['capacity-pools'][0].overrides[0].capacity, 7)
    const none = await perform(payload, { user: owner, type: 'capacity.adjust', input: { category: 'pains', date: '2026-10-31', delta: '1' }, now: fri })
    assert.equal(none.code, 'capacity_missing')
  })
})

describe('public closure notice (FR/EN/ES)', async () => {
  const { closureNotice } = await import('../../../src/lib/studio/closure.js')
  test('active closure: when it reopens, in each language', () => {
    const s = shop({ closure: { active: true, until: new Date('2026-10-31T09:00:00-04:00').toISOString() } })
    assert.equal(closureNotice(s, 'fr', fri).text, 'Fermeture exceptionnelle : la boutique rouvre le samedi 31 octobre à 9 h.')
    assert.match(closureNotice(s, 'en', fri).text, /^Temporarily closed: the shop reopens on Saturday, October 31 at 9/)
    assert.doesNotMatch(closureNotice(s, 'en', fri).text, /\.\.$/)
    const late = shop({ closure: { active: true, until: new Date('2026-10-31T11:22:00-04:00').toISOString() } })
    assert.match(closureNotice(late, 'en', fri).text, /at 11:22\sa\.m\.$/)
    assert.equal(closureNotice(s, 'es', fri).text, 'Cierre excepcional: la tienda reabre el sábado, 31 de octubre a las 09:00.')
  })
  test('« Demain » closure: the closed day within a week; nothing otherwise', () => {
    const s = shop({ specialDays: [{ date: '2026-10-31T12:00:00.000Z', state: 'closed', label: 'Fermeture exceptionnelle' }] })
    assert.equal(closureNotice(s, 'fr', fri).text, 'Fermeture exceptionnelle le samedi 31 octobre.')
    assert.equal(closureNotice(shop(), 'fr', fri), null)
  })
})
