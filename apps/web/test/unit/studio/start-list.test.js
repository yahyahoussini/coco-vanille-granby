// « Pour bien démarrer » (todo.js): the launch steps in the order of docs/22, what is left of each, and done when nothing is.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startList } from '../../../src/lib/studio/todo.js'

const NOV = new Date('2026-11-05T15:00:00Z')

// A fake database: totals by collection; for products, by what the query filters on.
function ctx({ prices = 0, allergens = 0, facts = 0, ordering = 0, push = 0 } = {}) {
  const count = async ({ collection, where }) => {
    const q = JSON.stringify(where)
    if (collection === 'products') return { totalDocs: q.includes('priceEstimated') ? prices : allergens }
    if (collection === 'site-facts') return { totalDocs: facts }
    if (collection === 'audit-log') return { totalDocs: ordering }
    if (collection === 'push-subscriptions') return { totalDocs: push }
    throw new Error(`unexpected ${collection}`)
  }
  return { user: { id: 1, role: 'proprietaire' }, payload: { count } }
}

test('the order is the order of docs/22, and each step links where the work is', async () => {
  const lines = await startList(ctx({ prices: 48, allergens: 53, facts: 86 }), { now: NOV, shop: {} })
  assert.deepEqual(lines.map((l) => l.key), ['prices', 'allergens', 'facts', 'ordering', 'feasts', 'push'])
  assert.equal(lines[0].href, '/plus/produits/?vue=prix')
  assert.equal(lines[1].href, '/plus/produits/?vue=allergenes')
  assert.equal(lines[2].href, '/plus/faits/')
  assert.equal(lines[3].href, '/boutique/#reservation')
  assert.equal(lines[4].href, '/boutique/#jours-speciaux')
  assert.equal(lines[5].href, '/plus/reglages/#alertes-section')
  assert.ok(lines.every((l) => !l.done))
})

test('what is left, in words; one or many', async () => {
  const many = await startList(ctx({ prices: 48, allergens: 53, facts: 86 }), { now: NOV, shop: {} })
  assert.equal(many[0].left, '48 produits à vérifier')
  assert.equal(many[1].left, '53 fiches à cocher')
  assert.equal(many[2].left, '86 réponses à vérifier')
  const one = await startList(ctx({ prices: 1, allergens: 1, facts: 1 }), { now: NOV, shop: {} })
  assert.equal(one[0].left, '1 produit à vérifier')
  assert.equal(one[1].left, '1 fiche à cocher')
  assert.equal(one[2].left, '1 réponse à vérifier')
})

test('the online ordering settings count as read once the form was saved', async () => {
  assert.equal((await startList(ctx(), { now: NOV, shop: {} }))[3].done, false)
  assert.equal((await startList(ctx({ ordering: 1 }), { now: NOV, shop: {} }))[3].done, true)
})

test('the Fêtes: Christmas and New Year’s Day while they are near and nobody has chosen', async () => {
  const left = (await startList(ctx(), { now: NOV, shop: {} }))[4]
  assert.equal(left.done, false)
  assert.equal(left.left, 'Noël, Jour de l’An : ouvert ou fermé?')
  const decided = { specialDays: [{ date: '2026-12-25', state: 'closed' }, { date: '2027-01-01', state: 'closed' }] }
  assert.equal((await startList(ctx(), { now: NOV, shop: decided }))[4].done, true)
  // Saved but still « à confirmer » is not chosen.
  const unsure = { specialDays: [{ date: '2026-12-25', state: 'to_confirm' }, { date: '2027-01-01', state: 'closed' }] }
  assert.equal((await startList(ctx(), { now: NOV, shop: unsure }))[4].left, 'Noël : ouvert ou fermé?')
  // In March nothing is near: not a step left, and the list does not wait for it.
  assert.equal((await startList(ctx(), { now: new Date('2027-03-01T15:00:00Z'), shop: {} }))[4].done, true)
})

test('every step done: the screen has nothing left to show', async () => {
  const decided = { specialDays: [{ date: '2026-12-25', state: 'closed' }, { date: '2027-01-01', state: 'open' }] }
  const lines = await startList(ctx({ ordering: 1, push: 1 }), { now: NOV, shop: decided })
  assert.ok(lines.every((l) => l.done))
})
