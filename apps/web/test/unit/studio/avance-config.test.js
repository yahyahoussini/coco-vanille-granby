// « Réglages techniques » (Payload's admin) speaks plain French to the shop, and the words stay words: no database change,
// no server check lost. Pins what is easy to break by accident when a field is added.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { collections } from '../../../src/collections/index.js'
import { globals } from '../../../src/globals/index.js'
import { TECHNICAL } from '../../../src/collections/avance.js'

const owner = { user: { role: 'proprietaire' } }
const manager = { user: { role: 'gerant' } }
const agency = { user: { role: 'agence' } }

const bySlug = (slug) => collections.find((c) => c.slug === slug) || globals.find((g) => g.slug === slug)
const isHidden = (entity, who) => (typeof entity.admin?.hidden === 'function' ? entity.admin.hidden(who) : Boolean(entity.admin?.hidden))

// Every field of every collection and global, nested ones too.
function* allFields() {
  function* walk(fields, where) {
    for (const f of fields || []) {
      yield { field: f, where: `${where}.${f.name}` }
      yield* walk(f.fields, `${where}.${f.name}`)
    }
  }
  for (const e of [...collections, ...globals]) yield* walk(e.fields, e.slug)
}

const find = (path) => {
  const [slug, ...names] = path.split('.')
  let fields = bySlug(slug).fields
  let f
  for (const name of names) {
    f = fields.find((x) => x.name === name)
    assert.ok(f, `${path}: no field ${name}`)
    fields = f.fields
  }
  return f
}

describe('labels', () => {
  test('every collection and global has its French name', () => {
    for (const c of collections) assert.ok(c.labels?.singular && c.labels?.plural, c.slug)
    for (const g of globals) assert.ok(g.label, g.slug)
  })

  test('every field a person can see has a French label, every list its row name', () => {
    for (const { field, where } of allFields()) {
      if (field.admin?.hidden === true) continue
      assert.ok(field.label, `${where}: no label`)
      if (field.type === 'array') assert.ok(field.labels?.singular, `${where}: no row name`)
    }
  })

  test('every option shows a word, its value stays what the database holds', () => {
    for (const { field, where } of allFields()) {
      for (const option of field.options || []) {
        assert.equal(typeof option, 'object', `${where}: raw option ${option}`)
        assert.ok(option.label && option.value, `${where}: ${JSON.stringify(option)}`)
      }
    }
    assert.deepEqual(find('orders.status').options.map((o) => o.value), ['pending_payment', 'paid', 'ready', 'picked_up', 'not_picked_up', 'cancelled', 'refunded'])
    assert.deepEqual(find('capacity-pools.perWeekday.day').options.map((o) => o.value), ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
    assert.deepEqual(find('redirects.code').options.map((o) => o.value), ['301', '302', '410'])
  })

  test('no developer words where the shop reads them', () => {
    const banned = /\[\[|FACT NEEDED|SoldOut|BackOrder|PreOrder|E\.164|§|\bseed\b/i
    for (const { field, where } of allFields()) {
      for (const text of [field.label, field.admin?.description, ...(field.options || []).map((o) => o.label)]) {
        if (typeof text === 'string') assert.doesNotMatch(text, banned, `${where}: ${text}`)
      }
    }
  })
})

describe('what stays off the owner’s screens', () => {
  test('the eleven collections leave the owner’s menu and stay for the others', () => {
    for (const slug of ['redirects', 'capacity-pools', 'categories', 'allergens', 'seasons', 'products', 'orders', 'requests', 'request-photos', 'messages', 'reviews']) {
      assert.equal(isHidden(bySlug(slug), owner), true, slug)
      assert.equal(isHidden(bySlug(slug), manager), false, slug)
    }
    for (const slug of ['redirects', 'capacity-pools', 'categories', 'allergens', 'seasons', 'products', 'orders', 'reviews']) assert.equal(isHidden(bySlug(slug), agency), false, slug)
    // The agency never reads a customer's photos, as before.
    assert.equal(isHidden(bySlug('request-photos'), agency), true)
  })

  test('what the owner keeps', () => {
    for (const slug of ['pages', 'media', 'posts', 'questions', 'site-facts', 'users', 'audit-log', 'business', 'shop']) assert.equal(isHidden(bySlug(slug), owner), false, slug)
  })

  test('technical fields carry the class only the owner’s stylesheet hides', () => {
    for (const path of ['allergens.code', 'categories.slug', 'products.slug', 'products.productionCategory', 'products.variants.sku', 'products.variants.packCount', 'products.capacityUnits', 'products.productionOffsetDays', 'products.cakeMessageMax', 'products.everSold', 'products.vitrine', 'products.vitrinePlanned', 'pages.key', 'pages.tier', 'pages.condition', 'pages.h1', 'pages.answer', 'posts.key', 'posts.photo', 'posts.related', 'posts.slug', 'orders.holdExpiresAt', 'orders.accessToken', 'orders.attribution', 'orders.boxToken', 'orders.contractSentAt', 'orders.timeline', 'requests.quote.paymentLink', 'requests.accessToken', 'requests.attribution', 'requests.timeline', 'audit-log.ip', 'audit-log.before', 'audit-log.after', 'audit-log.result', 'audit-log.key', 'audit-log.undoUntil', 'audit-log.undoneAt', 'audit-log.undoOf', 'business.geo', 'business.google.cid', 'business.google.kgmid', 'business.google.placeId', 'business.sameAs', 'business.priceRange', 'business.mapaqPermit', 'shop.ordering.termsVersion']) {
      assert.equal(find(path).admin?.className, TECHNICAL, path)
    }
    assert.equal(find('users.uiLanguage').admin?.hidden, true)
  })

  test('the owner’s own role, active and mayClose are hidden by the field’s component, not by a condition', () => {
    for (const path of ['users.role', 'users.active', 'users.mayClose']) assert.match(find(path).admin?.components?.Field, /NotOnOwnRecord/, path)
  })

  // admin.condition is not a display option on Postgres: on a required field (or a list with required fields inside) it drops
  // NOT NULL from the column, so it needs a migration, and when it is false the server stops validating that field for that person,
  // Studio's own writes included. The owner's slug, photo and related rules on a post would be gone.
  test('no field hides itself with admin.condition', () => {
    for (const { field, where } of allFields()) assert.equal(field.admin?.condition, undefined, where)
  })
})
