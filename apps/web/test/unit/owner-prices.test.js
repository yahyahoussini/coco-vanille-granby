// The owner's price list of 2026-12-07 and the Google hours of 2026-12-23: the numbers are the ones written, the seed and
// the migration use the same records, and the hours fix touches only a Sunday closing at 17 h (5 p.m.).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CAKE_BY_PEOPLE, CLASSIC_CAKES, PASTRIES, PARIS_BREST, FACTS } from '../../src/seed/price-list-2026-12-07.js'
import { HOURS_GOOGLE, SPECIAL_DAYS_GOOGLE, fixSundayHours, fixSundayDeep } from '../../src/seed/hours-2026-12-23.js'
import { OFFERS, SHOP_PRODUCTS } from '../../src/seed/launch-data.js'
import { PROPOSALS } from '../../src/lib/facts-proposals.js'
import { HOURS } from '../../src/seed/content.js'
import { BULK_LEAD } from '../../src/lib/ordering/lines.js'
import { BANNED } from '../../src/lib/copy-rules.js'

const cents = (text) => {
  const [, units, dec = '00'] = text.match(/(\d+)(?:,(\d\d))?\s?\$?\s*$/)
  return Number(units) * 100 + Number(dec)
}

test('every price is the one the owner wrote', () => {
  assert.deepEqual(CAKE_BY_PEOPLE.map((v) => [v.portionsMin, v.priceCents]), [[6, 3200], [8, 4200], [10, 5200], [12, 6300]])
  for (const p of PASTRIES) assert.equal(p.priceCents, cents(p.asWritten), p.asWritten)
  assert.equal(PARIS_BREST.variants[0].priceCents, 550)
  assert.equal(PASTRIES.length, 13)
})

test('the seed and the answers say the same', () => {
  for (const slug of CLASSIC_CAKES) assert.deepEqual(OFFERS[slug].variants, CAKE_BY_PEOPLE, slug)
  assert.deepEqual(OFFERS['paris-brest'].variants, PARIS_BREST.variants)
  for (const [key, a] of Object.entries(FACTS)) assert.deepEqual({ fr: PROPOSALS[key].fr, en: PROPOSALS[key].en }, a, key)
  for (const p of PASTRIES) for (const [re, why] of BANNED) assert.doesNotMatch(`${p.title} ${p.fr} ${p.en} ${p.enText}`, re, why)
})

test('the pastry answers: the Paris-Brest’s own price, the range of the other sweet ones, the names of the list', () => {
  const others = [...PASTRIES.filter((p) => !p.variant).map((p) => p.priceCents), ...['mousse-au-chocolat', 'gateau-royal', 'verrine-kunafa-pistache'].map((slug) => SHOP_PRODUCTS.find((p) => p.slug === slug).offer.variants[0].priceCents)]
  const [paris, low, high] = [PARIS_BREST.variants[0].priceCents, Math.min(...others), Math.max(...others)].map((c) => (c / 100).toFixed(2))
  const { fr, en } = PROPOSALS['prix-patisseries']
  assert.equal(fr, `${paris} $ le Paris-Brest, avant taxes; à titre indicatif, les autres pâtisseries sucrées individuelles vont de ${low} $ à ${high} $`.replace(/(\d)\.(\d)/g, '$1,$2'))
  assert.equal(en, `$${paris} for the Paris-Brest, before taxes; as a guide, the other individual sweet pastries run from $${low} to $${high}`)
  for (const name of ['millefeuille', 'éclair', 'opéra', 'St-Honoré']) {
    assert.ok(PASTRIES.some((p) => p.title.toLowerCase() === name.toLowerCase()), name)
    for (const key of ['liste-patisseries', 'patisseries-saison']) for (const locale of ['fr', 'en']) assert.ok(PROPOSALS[key][locale].includes(name), `${key} ${locale}: ${name}`)
  }
})

// The site applies these notices itself (lib/ordering/lines.js bulkLead), online as on the phone: the answers say the same.
test('large quantities: the answers give the numbers the box applies, and both ways to order', () => {
  const said = { viennoiseries: 'boites-groupes', pains: 'pain-quantite', patisseries: 'patisseries-evenement' }
  assert.deepEqual(Object.keys(said).sort(), Object.keys(BULK_LEAD).sort())
  for (const [family, key] of Object.entries(said)) {
    const { from, hours } = BULK_LEAD[family]
    assert.match(PROPOSALS[key].fr, new RegExp(`^Oui : à partir de ${from} \\S+, avec ${hours} h d’avance, en ligne ou par téléphone au `), key)
    assert.match(PROPOSALS[key].en, new RegExp(`^Yes: from ${from} \\S+, ${hours} hours ahead, online or by phone at `), key)
  }
})

test('hours: Sunday closes at 16 h, Christmas Day 10 h to 14 h, the seed uses the same record', () => {
  assert.deepEqual(HOURS, HOURS_GOOGLE)
  assert.deepEqual(HOURS_GOOGLE.find((h) => h.day === 'Sunday'), { day: 'Sunday', opens: '09:30', closes: '16:00' })
  assert.equal(SPECIAL_DAYS_GOOGLE[0].date.slice(0, 10), '2026-12-25')
})

test('the page sentences: only a Sunday at 17 h (5 p.m.) changes', () => {
  assert.equal(fixSundayHours('du mercredi au samedi de 8 h 30 à 17 h 30, et le dimanche de 9 h 30 à 17 h; fermé le lundi'), 'du mercredi au samedi de 8 h 30 à 17 h 30, et le dimanche de 9 h 30 à 16 h; fermé le lundi')
  assert.equal(fixSundayHours('le dimanche\u00a0de 9\u00a0h\u00a030 à 17\u00a0h.'), 'le dimanche\u00a0de 9\u00a0h\u00a030 à 16\u00a0h.')
  assert.equal(fixSundayHours('and Sunday from 9:30 a.m. to 5 p.m.; closed'), 'and Sunday from 9:30 a.m. to 4 p.m.; closed')
  assert.equal(fixSundayHours('du mercredi au samedi de 8 h 30 à 17 h 30'), 'du mercredi au samedi de 8 h 30 à 17 h 30')
  assert.equal(fixSundayHours('dimanche de 9 h 30 à 17 h 30'), 'dimanche de 9 h 30 à 17 h 30')
  assert.deepEqual(fixSundayDeep({ id: 'a', faq: [{ id: 'b', answer: 'Sunday 9:30 a.m. to 5 p.m.' }] }), { id: 'a', faq: [{ id: 'b', answer: 'Sunday 9:30 a.m. to 4 p.m.' }] })
})
