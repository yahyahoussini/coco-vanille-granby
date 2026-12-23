// The owner's price list of 2026-12-07 and the Google hours of 2026-12-23: the numbers are the ones written, the seed and
// the migration use the same records, and the hours fix touches only a Sunday closing at 17 h (5 p.m.).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CAKE_BY_PEOPLE, CLASSIC_CAKES, PASTRIES, PARIS_BREST, FACTS } from '../../src/seed/price-list-2026-12-07.js'
import { HOURS_GOOGLE, SPECIAL_DAYS_GOOGLE, fixSundayHours, fixSundayDeep } from '../../src/seed/hours-2026-12-23.js'
import { OFFERS } from '../../src/seed/launch-data.js'
import { PROPOSALS } from '../../src/lib/facts-proposals.js'
import { HOURS } from '../../src/seed/content.js'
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
