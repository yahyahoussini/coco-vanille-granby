// Special days and the « Ouvert » pill (components/site/hours.js), and the special hours in the Bakery node.
import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import { upcomingSpecialDays, openState, pillSchedule } from '../../src/components/site/hours.js'
import { bakeryNode, graph } from '../../src/lib/schema.js'
import { nextOpening } from '../../src/lib/studio/time.js'
import { HOURS } from '../../src/seed/content.js'

// Placeholder hours for tests only, never owner facts.
const at = (iso, hhmm) => new Date(`${iso}T${hhmm}:00-04:00`)
const shop = (over = {}) => ({
  hours: [
    { day: 'Thursday', opens: '09:00', closes: '16:30' },
    { day: 'Friday', opens: '09:00', closes: '16:30' },
  ],
  specialDays: [],
  closure: { active: false },
  ...over,
})

describe('upcoming special days', () => {
  test('from today, sorted, within the window; past and far days left out', () => {
    const s = shop({
      specialDays: [
        { date: '2026-12-24T12:00:00.000Z', state: 'special', opens: '09:00', closes: '14:00', label: 'Veille de Noël' },
        { date: '2026-10-29T12:00:00.000Z', state: 'closed', label: 'Fermeture exceptionnelle' },
        { date: '2026-10-20T12:00:00.000Z', state: 'closed' },
        { date: '2027-03-01T12:00:00.000Z', state: 'closed' },
      ],
    })
    const days = upcomingSpecialDays(s, { now: at('2026-10-27', '10:00'), days: 60 })
    // Friday 25 December: a statutory holiday nobody has answered for, on a day the shop usually opens.
    assert.deepEqual(days.map((d) => [d.date, d.state]), [['2026-10-29', 'closed'], ['2026-12-24', 'special'], ['2026-12-25', 'to_confirm']])
    assert.equal(days[1].label, 'Veille de Noël')
    assert.equal(days[2].label, 'Noël')
  })

  test('a holiday is « à confirmer » in the page’s language, once, and never on a day the shop is closed anyway', () => {
    const near = (over, opts) => upcomingSpecialDays(shop(over), { now: at('2026-12-23', '10:00'), days: 45, ...opts }).map((d) => [d.date, d.state, d.label])
    assert.deepEqual(near({ specialDays: [{ date: '2026-12-25T12:00:00.000Z', state: 'special', opens: '10:00', closes: '14:00', label: 'Noël' }] }), [['2026-12-25', 'special', 'Noël'], ['2027-01-01', 'to_confirm', 'Jour de l’An']])
    assert.deepEqual(near({ specialDays: [{ date: '2026-12-25T12:00:00.000Z', state: 'closed' }] }, { locale: 'en' })[1], ['2027-01-01', 'to_confirm', 'New Year’s Day'])
    assert.deepEqual(near({ hours: [{ day: 'Saturday', opens: '09:00', closes: '15:00' }] }), [])
  })

  test('a closure has answered for the holidays before the shop reopens: none of them is « à confirmer »', () => {
    const near = (until) => upcomingSpecialDays(shop({ closure: { active: true, until } }), { now: at('2026-12-27', '10:00') }).map((d) => d.date)
    assert.deepEqual(near('2027-01-06T13:30:00.000Z'), [])
    assert.deepEqual(near('2026-12-30T13:30:00.000Z'), ['2027-01-01'])
    assert.deepEqual(near(null), ['2027-01-01'])
  })

  test('the names Studio writes in French are said in the page’s language; one of the shop’s own stays as typed', () => {
    const day = (date, label) => ({ date: `${date}T12:00:00.000Z`, state: 'closed', label })
    const specialDays = [day('2026-12-24', 'Fermeture exceptionnelle'), day('2026-12-25', 'Noël'), day('2026-12-31', 'Vacances'), day('2027-01-01', 'Jour de l’An'), day('2027-01-02', 'Inventaire')]
    const names = (locale) => upcomingSpecialDays(shop({ specialDays }), { now: at('2026-12-23', '10:00'), locale }).map((d) => d.label)
    assert.deepEqual(names('fr'), specialDays.map((d) => d.label))
    assert.deepEqual(names('en'), ['Exceptional closure', 'Christmas Day', 'Annual holidays', 'New Year’s Day', 'Inventaire'])
  })
})

describe('open now (pill)', () => {
  test('regular week: open until closing, closed after', () => {
    assert.deepEqual(openState(shop(), at('2026-10-29', '10:00')), { open: true, closes: '16:30' })
    assert.deepEqual(openState(shop(), at('2026-10-29', '17:00')), { open: false })
  })

  test('a holiday nobody has answered for shows no « Ouvert », and is not announced as the next opening', () => {
    assert.equal(openState(shop(), at('2026-12-25', '11:00')), null)
    assert.equal(nextOpening(shop(), at('2026-12-24', '20:00')).toISOString().slice(0, 10), '2026-12-31')
  })

  test('a closed special day wins over the week; special hours replace it', () => {
    const closed = shop({ specialDays: [{ date: '2026-10-29T12:00:00.000Z', state: 'closed' }] })
    assert.deepEqual(openState(closed, at('2026-10-29', '10:00')), { open: false })
    const short = shop({ specialDays: [{ date: '2026-10-29T12:00:00.000Z', state: 'special', opens: '09:00', closes: '12:00' }] })
    assert.deepEqual(openState(short, at('2026-10-29', '11:00')), { open: true, closes: '12:00' })
    assert.deepEqual(openState(short, at('2026-10-29', '13:00')), { open: false })
  })

  test('an exceptional closure says closed until it ends', () => {
    const s = shop({ closure: { active: true, until: at('2026-10-30', '09:00').toISOString() } })
    assert.deepEqual(openState(s, at('2026-10-29', '10:00')), { open: false })
    assert.deepEqual(openState(s, at('2026-10-30', '10:00')), { open: true, closes: '16:30' })
  })

  test('unknown hours or a day « à confirmer » → no pill', () => {
    assert.equal(openState({ hours: [] }, at('2026-10-29', '10:00')), null)
    assert.equal(openState(shop({ specialDays: [{ date: '2026-10-29T12:00:00.000Z', state: 'to_confirm' }] }), at('2026-10-29', '10:00')), null)
  })

  test('the browser gets only what the pill needs', () => {
    const s = shop({ closure: { active: true, until: '2026-10-30T13:00:00.000Z', reason: 'tempete', message: 'x' }, specialDays: [{ date: '2026-10-28T12:00:00.000Z', state: 'closed', label: 'x' }] })
    const p = pillSchedule(s, at('2026-10-27', '10:00'))
    assert.deepEqual(Object.keys(p).sort(), ['closure', 'hours', 'specialDays'])
    assert.deepEqual(p.closure, { active: true, until: '2026-10-30T13:00:00.000Z' })
    assert.equal(p.specialDays.length, 1)
  })
})

// The real week seeded on 2026-10-27 (the shop's Google listing, research/01 « Update 2026-10-27 »). Dates in EDT.
describe('the seeded week in the « Ouvert » pill', () => {
  const real = { hours: HOURS, specialDays: [], closure: { active: false } }
  test('closed Monday and Tuesday, all day', () => {
    assert.deepEqual(openState(real, at('2026-10-26', '10:00')), { open: false })
    assert.deepEqual(openState(real, at('2026-10-27', '15:54')), { open: false })
  })
  test('Wednesday to Saturday: open from 8:30 until 17:30', () => {
    assert.deepEqual(openState(real, at('2026-10-28', '08:29')), { open: false })
    assert.deepEqual(openState(real, at('2026-10-28', '08:30')), { open: true, closes: '17:30' })
    assert.deepEqual(openState(real, at('2026-10-31', '17:29')), { open: true, closes: '17:30' })
    assert.deepEqual(openState(real, at('2026-10-31', '17:30')), { open: false })
  })
  test('Sunday: open from 9:30 until 16:00', () => {
    assert.deepEqual(openState(real, at('2026-10-25', '09:15')), { open: false })
    assert.deepEqual(openState(real, at('2026-10-25', '09:30')), { open: true, closes: '16:00' })
    assert.deepEqual(openState(real, at('2026-10-25', '15:59')), { open: true, closes: '16:00' })
    assert.deepEqual(openState(real, at('2026-10-25', '16:00')), { open: false })
  })
})

describe('special hours in the Bakery node', () => {
  test('closed days are 00:00–00:00, special hours carry theirs, « à confirmer » is left out', () => {
    const days = [
      { date: '2026-10-29', state: 'closed' },
      { date: '2026-12-24', state: 'special', opens: '09:00', closes: '14:00' },
      { date: '2026-12-26', state: 'to_confirm' },
    ]
    const node = graph([bakeryNode({ name: 'Pâtisserie Coco Vanille' }, shop(), 'fr', days)])['@graph'][0]
    assert.deepEqual(node.specialOpeningHoursSpecification, [
      { '@type': 'OpeningHoursSpecification', validFrom: '2026-10-29', validThrough: '2026-10-29', opens: '00:00', closes: '00:00' },
      { '@type': 'OpeningHoursSpecification', validFrom: '2026-12-24', validThrough: '2026-12-24', opens: '09:00', closes: '14:00' },
    ])
    assert.equal(graph([bakeryNode({ name: 'x' }, shop(), 'fr')])['@graph'][0].specialOpeningHoursSpecification, undefined)
  })
})
