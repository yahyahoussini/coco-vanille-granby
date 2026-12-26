// Order actions through the engine: « Marquer prête » texts after the undo window and « Annuler » stops it;
// hand-over by code or « Client reconnu »; bulk; the state machine and the role matrix still apply.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { fakePayload } from '../ordering/fake-payload.js'
import { perform, undo, UNDO_SECONDS } from '../../../src/lib/studio/actions/index.js'

const lea = { id: 2, role: 'comptoir', name: 'Léa', active: true }
const owner = { id: 1, role: 'proprietaire', name: 'Proprio', active: true }
const device = { id: 't', kind: 'tablette', shared: true }
const business = { name: 'Pâtisserie Coco Vanille', phoneDisplay: '450-372-7177', address: { street: '3, rue Court', city: 'Granby' } }
const shopG = { hours: [{ day: 'Saturday', opens: '09:00', closes: '15:00' }] }
const order = (id, status, extra = {}) => ({ id, number: 1000 + id, status, locale: 'fr', customer: { firstName: 'Julie', lastName: 'T.', phone: '+15145550101' }, pickupDate: '2026-10-31T12:00:00.000Z', pickupWindowStart: '10:15', pickupWindowEnd: '10:30', pickupCode: '4821', items: [{ title: 'Paris-Brest', qty: 1 }], totals: { totalCents: 4800, balanceCents: 0 }, payment: { provider: 'mock', status: 'paid' }, timeline: [], ...extra })
const setup = (orders) => fakePayload({ globals: { business, shop: shopG }, collections: { orders } })

// A text service is connected in these tests (the wording without one has its own test below).
process.env.SMS_PROVIDER = 'twilio'

describe('« Marquer prête »', () => {
  test('status Prête, texto queued after the undo window', async () => {
    const payload = setup([order(42, 'paid')])
    const now = new Date()
    const r = await perform(payload, { user: lea, device, type: 'order.ready', input: { orderId: 42 }, now })
    assert.ok(r.ok, r.message)
    assert.equal(payload.store.orders[0].status, 'ready')
    const [sms] = payload.store.messages
    assert.equal(sms.template, 'order_ready')
    assert.equal(sms.status, 'queued')
    assert.ok(new Date(sms.sendAfter).getTime() >= now.getTime() + UNDO_SECONDS * 1000, 'the texto waits for the undo window')
    assert.match(r.message, /texto à Julie T\./)
  })

  test('no text service yet: Studio says to call, never that a text is leaving', async () => {
    process.env.SMS_PROVIDER = 'log'
    try {
      const payload = setup([order(43, 'paid')])
      const r = await perform(payload, { user: lea, device, type: 'order.ready', input: { orderId: 43 }, now: new Date() })
      assert.ok(r.ok, r.message)
      assert.match(r.message, /appelez Julie T\. si besoin/)
      assert.doesNotMatch(r.message, /texto/)
    } finally {
      process.env.SMS_PROVIDER = 'twilio'
    }
  })

  test('a customer known by email only: « écrivez », since no email leaves either', async () => {
    const payload = setup([order(43, 'paid', { customer: { firstName: 'Julie', lastName: 'T.', email: 'julie@example.com' } })])
    const r = await perform(payload, { user: lea, device, type: 'order.ready', input: { orderId: 43 }, now: new Date() })
    assert.match(r.message, /prête · écrivez à Julie T\. si besoin/)
  })

  test('« Annuler » inside the window: back to Confirmée, nothing leaves', async () => {
    const payload = setup([order(42, 'paid')])
    const r = await perform(payload, { user: lea, device, type: 'order.ready', input: { orderId: 42 } })
    const u = await undo(payload, { user: lea, device, id: r.undo.id })
    assert.ok(u.ok, u.message)
    assert.equal(payload.store.orders[0].status, 'paid')
    assert.equal(payload.store.messages[0].status, 'cancelled')
  })

  test('a cancelled order is refused with the reason', async () => {
    const payload = setup([order(42, 'cancelled')])
    const r = await perform(payload, { user: lea, device, type: 'order.ready', input: { orderId: 42 } })
    assert.equal(r.ok, false)
    assert.match(r.message, /la commande 1042 a été annulée/)
    assert.equal((payload.store.messages || []).length, 0)
  })

  test('bulk: the ready ones, the others skipped', async () => {
    const payload = setup([order(1, 'paid'), order(2, 'paid'), order(3, 'picked_up')])
    const r = await perform(payload, { user: lea, device, type: 'order.bulkReady', input: { orderIds: ['1', '2', '3'] } })
    assert.ok(r.ok)
    assert.deepEqual(payload.store.orders.map((o) => o.status), ['ready', 'ready', 'picked_up'])
    assert.equal(payload.store.messages.length, 2)
    assert.match(r.message, /^2 commandes prêtes · 2 clients prévenus dans 30 s · 1 ignorée/)
    await undo(payload, { user: lea, id: r.undo.id })
    assert.deepEqual(payload.store.orders.map((o) => o.status), ['paid', 'paid', 'picked_up'])
  })

  test('bulk without a text service: no customer is said to be told', async () => {
    process.env.SMS_PROVIDER = 'log'
    try {
      const r = await perform(setup([order(1, 'paid'), order(2, 'paid')]), { user: lea, device, type: 'order.bulkReady', input: { orderIds: ['1', '2'] } })
      assert.equal(r.message, '2 commandes prêtes')
    } finally {
      process.env.SMS_PROVIDER = 'twilio'
    }
  })
})

describe('« Proposer un autre créneau »', () => {
  const ask = (payload) => perform(payload, { user: lea, device, type: 'order.otherSlot', input: { orderId: 42 }, now: new Date() })

  test('with a text service: a texto held for the undo window', async () => {
    const payload = setup([order(42, 'paid')])
    const r = await ask(payload)
    assert.match(r.message, /^Texto à Julie T\. dans 30 s/)
    assert.equal(payload.store.messages[0].template, 'other_slot')
    assert.equal(payload.store.orders[0].timeline.at(-1).note, 'Autre créneau proposé par texto')
    assert.ok(r.undo)
  })

  test('without one: nothing is queued, the answer gives the number to call, and there is nothing to undo', async () => {
    process.env.SMS_PROVIDER = 'log'
    try {
      const payload = setup([order(42, 'paid')])
      const r = await ask(payload)
      assert.equal(r.message, 'Appelez Julie T. au 514-555-0101 pour choisir une autre heure : aucun texto ne part encore.')
      assert.equal((payload.store.messages || []).length, 0)
      assert.equal(payload.store.orders[0].timeline.at(-1).note, 'Autre créneau : client à appeler')
      assert.match(payload.store['audit-log'][0].summary, /a noté un appel à faire pour changer l’heure de la commande 1042/)
      assert.equal(r.undo, null)
    } finally {
      process.env.SMS_PROVIDER = 'twilio'
    }
  })
})

test('a phone order: no payment link while no text leaves', async () => {
  process.env.SMS_PROVIDER = 'log'
  try {
    const payload = setup([])
    const r = await perform(payload, { user: lea, device, type: 'order.phone', input: { payment: 'lien', items: ['1.0.1'] } })
    assert.equal(r.code, 'no_texts')
    assert.equal(payload.store.orders.length, 0)
  } finally {
    process.env.SMS_PROVIDER = 'twilio'
  }
})

describe('« Remettre la commande »', () => {
  test('wrong code refused; right code or « Client reconnu » → Récupérée', async () => {
    const payload = setup([order(42, 'ready'), order(43, 'ready')])
    const wrong = await perform(payload, { user: lea, device, type: 'order.pickup', input: { orderId: 42, code: '1111' } })
    assert.equal(wrong.code, 'code')
    assert.equal(payload.store.orders[0].status, 'ready')
    const ok = await perform(payload, { user: lea, device, type: 'order.pickup', input: { orderId: 42, code: '4821' } })
    assert.ok(ok.ok)
    assert.equal(payload.store.orders[0].status, 'picked_up')
    const known = await perform(payload, { user: lea, device, type: 'order.pickup', input: { orderId: 43, recognized: 'true' } })
    assert.ok(known.ok)
    assert.equal(payload.store.orders[1].status, 'picked_up')
  })

  test('a balance due is recorded as paid at the counter, and undone with the hand-over', async () => {
    const payload = setup([order(42, 'ready', { totals: { totalCents: 4800, balanceCents: 4800 }, payment: { provider: 'counter', status: 'pending' } })])
    const r = await perform(payload, { user: lea, device, type: 'order.pickup', input: { orderId: 42, recognized: 'true' } })
    assert.match(r.message, /solde 48,00\s\$ encaissé/)
    assert.equal(payload.store.orders[0].totals.balanceCents, 0)
    assert.equal(payload.store.orders[0].payment.status, 'paid')
    await undo(payload, { user: lea, id: r.undo.id })
    assert.equal(payload.store.orders[0].status, 'ready')
    assert.equal(payload.store.orders[0].totals.balanceCents, 4800)
  })
})

describe('the customer is already at the counter', () => {
  test('a confirmed order is handed over directly; undo puts it back to Confirmée', async () => {
    const payload = setup([order(42, 'paid')])
    const r = await perform(payload, { user: lea, device, type: 'order.pickup', input: { orderId: 42, code: '4821' } })
    assert.ok(r.ok, r.message)
    assert.equal(payload.store.orders[0].status, 'picked_up')
    const u = await undo(payload, { user: lea, id: r.undo.id })
    assert.match(u.message, /Confirmée/)
    assert.equal(payload.store.orders[0].status, 'paid')
  })

  test('« Prête » then « Remettre »: the queued « vous attend au comptoir » is cancelled', async () => {
    const payload = setup([order(42, 'paid')])
    await perform(payload, { user: lea, device, type: 'order.ready', input: { orderId: 42 } })
    assert.equal(payload.store.messages[0].status, 'queued')
    const r = await perform(payload, { user: lea, device, type: 'order.pickup', input: { orderId: 42, recognized: 'true' } })
    assert.ok(r.ok)
    assert.equal(payload.store.messages[0].status, 'cancelled')
  })
})

describe('money actions', () => {
  test('Comptoir cannot cancel; the owner needs a reason and gets a 15-day refund timer', async () => {
    const payload = setup([order(42, 'paid')])
    assert.equal((await perform(payload, { user: lea, type: 'order.cancel', input: { orderId: 42, reason: 'x' } })).status, 403)
    assert.equal((await perform(payload, { user: owner, type: 'order.cancel', input: { orderId: 42 } })).code, 'reason_required')
    const r = await perform(payload, { user: owner, type: 'order.cancel', input: { orderId: 42, reason: 'Tempête' } })
    assert.ok(r.ok)
    assert.equal(payload.store.orders[0].status, 'cancelled')
    assert.ok(payload.store.orders[0].payment.refundDueBy)
    assert.equal(r.undo, null)
  })

  test('refund: owner only, step-up, then refunded (mock provider)', async () => {
    const payload = setup([order(42, 'cancelled', { payment: { provider: 'mock', status: 'paid', amountCents: 4800 } })])
    assert.equal((await perform(payload, { user: owner, type: 'order.refund', input: { orderId: 42, reason: 'Fermeture' } })).code, 'step_up')
    const r = await perform(payload, { user: owner, stepUp: true, type: 'order.refund', input: { orderId: 42, reason: 'Fermeture' } })
    assert.ok(r.ok, r.message)
    assert.equal(payload.store.orders[0].status, 'refunded')
    assert.equal(payload.store.orders[0].payment.status, 'refunded')
  })
})
