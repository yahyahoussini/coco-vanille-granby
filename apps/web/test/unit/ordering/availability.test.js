// Earliest pickup, bookable days and windows, closures and the product availability state (10 §3, 06 k).
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { onlineState, earliestReady, bookableDays, dayAvailability, firstBookable, readyLabel, cutoffLine, isTomorrow, productOfferState } from '../../../src/lib/ordering/availability.js'
import { productLine } from '../../../src/lib/ordering/lines.js'
import { usageFrom } from '../../../src/lib/ordering/capacity.js'
import { openWindows, closestWindows } from '../../../src/lib/ordering/slots.js'
import { errorText } from '../../../src/lib/ordering/errors.js'
import { shop, pools, cake, croissant, local } from './fixtures.js'

const line = (p, qty = 1) => productLine(p, 0, qty)
const nb = (s) => s.replace(/[  ]/g, ' ')

describe('online state', () => {
  test('no hours → no online slots, and the reason says why', () => {
    const s = shop({ hours: [] })
    assert.equal(onlineState(s, local('2026-10-27', '10:00')).reason, 'hours')
    const r = bookableDays([line(cake())], s, { now: local('2026-10-27', '10:00'), pools: pools() })
    assert.deepEqual(r.days, [])
    assert.equal(r.reason, 'hours')
  })

  test('ordering disabled → request form for the public; Studio phone orders still work', () => {
    const s = shop({ ordering: { enabled: false } })
    assert.equal(onlineState(s).reason, 'disabled')
    assert.equal(onlineState(s, new Date(), { source: 'phone' }).open, true)
  })

  test('online pause blocks the web until its end, never Studio', () => {
    const now = local('2026-10-27', '10:00')
    const s = shop({ onlinePause: { active: true, until: '2026-10-28T12:00:00.000Z' } })
    assert.equal(onlineState(s, now).reason, 'paused')
    assert.equal(onlineState(s, now, { source: 'phone' }).open, true)
    assert.equal(onlineState(s, local('2026-10-29', '10:00')).open, true)
  })

  test('a closure with no end closes everything; with an end, windows resume after it', () => {
    const now = local('2026-10-27', '10:00')
    assert.equal(onlineState(shop({ closure: { active: true } }), now).reason, 'closure')
    const s = shop({ closure: { active: true, until: local('2026-10-30', '12:00').toISOString() } })
    const d = dayAvailability([line(cake())], s, '2026-10-30', { now, pools: pools() })
    assert.equal(d.windows[0].start, '12:00')
    assert.equal(dayAvailability([line(cake())], s, '2026-10-29', { now, pools: pools() }).reason, 'closed')
  })
})

describe('earliest pickup', () => {
  test('2-day cake ordered Tue 27 Oct at 15:30 (after the 14 h cut-off) → Fri 30 Oct (10 §3.3)', () => {
    const r = earliestReady([line(cake())], shop(), local('2026-10-27', '15:30'))
    assert.equal(r.firstDay, '2026-10-30')
    assert.equal(r.afterCutoff, true)
  })

  test('before the cut-off the count starts today', () => {
    assert.equal(earliestReady([line(cake())], shop(), local('2026-10-27', '13:59')).firstDay, '2026-10-29')
  })

  test('no cut-off set → counted from tomorrow (never over-promise) and the cut-off line is a marker', () => {
    const s = shop({ ordering: { nextDayCutoff: '' } })
    const r = earliestReady([line(cake())], s, local('2026-10-27', '08:00'))
    assert.equal(r.cutoffMissing, true)
    assert.equal(r.firstDay, '2026-10-30')
    assert.match(cutoffLine(s), /\[\[FACT NEEDED: heure limite pour le lendemain\]\]/)
    assert.equal(cutoffLine(shop()), 'Commandez avant 14 h pour demain')
    // Shown only while tomorrow can be booked, by Granby's calendar (22 h there is already the next day in UTC).
    const late = new Date('2026-12-24T03:00:00Z')
    assert.equal(isTomorrow({ date: '2026-12-24' }, late), true)
    assert.equal(isTomorrow({ date: '2026-12-25' }, late), false)
    assert.equal(isTomorrow(undefined, late), false)
    assert.equal(cutoffLine(shop(), 'en'), 'Order by 2 p.m. for tomorrow')
  })

  test('the slowest item wins', () => {
    const r = earliestReady([line(croissant()), line(cake())], shop(), local('2026-10-27', '10:00'))
    assert.equal(r.firstDay, '2026-10-29')
  })

  test('no lead time set → not orderable (the owner sets it)', () => {
    assert.equal(earliestReady([line(cake({ leadTimeHours: 0 }))], shop(), new Date()).error, 'lead_time_missing')
    assert.equal(earliestReady([line(cake({ leadTimeHours: null }))], shop(), new Date()).error, 'lead_time_missing')
  })

  test('same day: now + lead time + busy-mode minutes, first window after that', () => {
    const now = local('2026-10-29', '10:07')
    const first = firstBookable([line(croissant())], shop(), { now, pools: pools() })
    assert.deepEqual([first.date, first.start, first.end], ['2026-10-29', '14:15', '14:30'])
    const busy = shop({ busy: { extraMinutes: 30, until: local('2026-10-29', '18:00').toISOString() } })
    assert.equal(firstBookable([line(croissant())], busy, { now, pools: pools() }).start, '14:45')
  })

  test('after DST ends (1 Nov 2026) windows still follow Granby wall time', () => {
    const now = local('2026-11-05', '07:50', '-05:00')
    const first = firstBookable([line(croissant({ leadTimeHours: 1 }))], shop(), { now, pools: pools() })
    assert.deepEqual([first.date, first.start], ['2026-11-05', '09:00'])
  })
})

describe('bookable days and windows', () => {
  test('a full pool skips the day: first date Sat 31 Oct with 24 windows', () => {
    const now = local('2026-10-27', '15:30')
    const full = pools({ gateaux: { overrides: [{ date: '2026-10-30T12:00:00.000Z', capacity: 0 }] } })
    const { days } = bookableDays([line(cake())], shop(), { now, pools: full })
    assert.equal(days[0].date, '2026-10-31')
    assert.equal(days[0].windows.length, 24)
    assert.deepEqual(days[0].windows[0], { start: '09:00', end: '09:15', booked: 0, remaining: 4 })
    assert.equal(days[0].windows.at(-1).end, '15:00')
  })

  test('no capacity set for the category → not orderable online', () => {
    const r = bookableDays([line(cake())], shop(), { now: local('2026-10-27', '10:00'), pools: [] })
    assert.deepEqual(r.days, [])
    assert.equal(r.reason, 'capacity_missing')
  })

  test('closed and « à confirmer » days: the site offers neither; by phone the second can be booked, and says so', () => {
    const now = local('2026-10-27', '10:00')
    const s = shop({
      specialDays: [
        { date: '2026-10-29T12:00:00.000Z', state: 'closed', label: 'Inventaire' },
        { date: '2026-10-30T12:00:00.000Z', state: 'to_confirm', label: 'À confirmer' },
      ],
    })
    const { days } = bookableDays([line(cake())], s, { now, pools: pools() })
    assert.equal(days[0].date, '2026-10-31')
    assert.equal(dayAvailability([line(cake())], s, '2026-10-30', { now, pools: pools() }).reason, 'holiday')
    const phone = bookableDays([line(cake())], s, { now, pools: pools(), source: 'phone' }).days
    assert.deepEqual([phone[0].date, phone[0].toConfirm], ['2026-10-30', true])
    assert.ok(!phone.some((d) => d.date === '2026-10-29'))
  })

  test('a statutory holiday nobody has answered for is not offered on the site; once the shop says « ouvert », it is', () => {
    // Friday 1 January 2027, a day the shop usually opens.
    const now = local('2026-12-23', '10:00', '-05:00')
    const offered = (over) => bookableDays([line(cake())], shop({ ordering: { maxDaysAhead: 20 }, ...over }), { now, pools: pools() }).days.map((d) => d.date)
    assert.ok(!offered().includes('2027-01-01'))
    assert.ok(offered().includes('2027-01-02'))
    assert.ok(offered({ specialDays: [{ date: '2027-01-01T12:00:00.000Z', state: 'open' }] }).includes('2027-01-01'))
    assert.ok(!offered({ specialDays: [{ date: '2027-01-01T12:00:00.000Z', state: 'closed' }] }).includes('2027-01-01'))
  })

  test('large quantities wait as long as the site says; a phone order is the shop’s own choice', () => {
    const now = local('2026-10-27', '10:00') // Tuesday
    const many = (n, over = {}) => [line(croissant({ leadTimeHours: 24, ...over }), n)]
    assert.equal(earliestReady(many(11), shop(), now).firstDay, '2026-10-28')
    const bulk = earliestReady(many(12), shop(), now)
    assert.deepEqual([bulk.firstDay, bulk.bulk.from, bulk.bulk.hours], ['2026-10-29', 12, 48])
    assert.equal(earliestReady(many(12), shop(), now, { source: 'phone' }).firstDay, '2026-10-28')
    // Two boxes of six count as twelve, and so do two kinds of croissants.
    assert.equal(earliestReady([line({ ...croissant({ leadTimeHours: 24 }), variants: [{ label: 'Boîte de 6', priceCents: 2400, packCount: 6 }] }, 2)], shop(), now).firstDay, '2026-10-29')
    assert.equal(earliestReady([...many(6), line(croissant({ id: 15, leadTimeHours: 24 }), 6)], shop(), now).firstDay, '2026-10-29')
    assert.equal(earliestReady(many(6, { productionCategory: 'pains' }), shop(), now).firstDay, '2026-10-29')
    assert.equal(earliestReady(many(12, { productionCategory: 'patisseries' }), shop(), now).firstDay, '2026-10-30')
    // Nothing to say when the product itself already needs as long.
    assert.equal(earliestReady(many(12, { leadTimeHours: 48 }), shop(), now).bulk, null)
  })

  test('more than the shop makes in a day is said as such, not as « complet »', () => {
    const r = bookableDays([line(cake(), 7)], shop(), { now: local('2026-10-27', '10:00'), pools: pools() })
    assert.deepEqual([r.days.length, r.reason], [0, 'too_many'])
    // The team taking a call is never told to call the shop.
    const phone = bookableDays([line(cake(), 7)], shop(), { now: local('2026-10-27', '10:00'), pools: pools(), source: 'phone' })
    assert.deepEqual([phone.reason, /appelez/.test(errorText(phone.reason))], ['too_many_phone', false])
  })

  test('special opening hours replace the week', () => {
    const s = shop({ specialDays: [{ date: '2026-12-24T12:00:00.000Z', state: 'special', opens: '08:00', closes: '12:00' }] })
    const w = openWindows(s, '2026-12-24', { now: local('2026-12-01', '10:00', '-05:00') })
    assert.deepEqual([w[0].start, w.at(-1).end, w.length], ['08:00', '12:00', 16])
  })

  test('maxDaysAhead caps the horizon', () => {
    const { days } = bookableDays([line(cake())], shop({ ordering: { maxDaysAhead: 5 } }), { now: local('2026-10-27', '10:00'), pools: pools() })
    assert.deepEqual(days.map((d) => d.date), ['2026-10-29', '2026-10-30', '2026-10-31'])
  })

  test('paid/ready orders and live 10-min holds fill windows; expired holds and cancelled orders do not', () => {
    const now = local('2026-10-27', '10:00')
    const at = (status, extra = {}) => ({ status, pickupDate: '2026-10-31T12:00:00.000Z', pickupWindowStart: '09:00', items: [{ qty: 1, units: 1, productionCategory: 'gateaux' }], ...extra })
    const usage = usageFrom({
      now,
      orders: [
        at('paid'),
        at('ready'),
        at('pending_payment', { holdExpiresAt: new Date(now.getTime() + 5 * 60e3).toISOString() }),
        at('pending_payment', { holdExpiresAt: new Date(now.getTime() - 60e3).toISOString() }),
        at('cancelled'),
      ],
    })
    const d = dayAvailability([line(cake())], shop(), '2026-10-31', { now, pools: pools(), usage })
    assert.deepEqual(d.windows[0], { start: '09:00', end: '09:15', booked: 3, remaining: 1 })
    const usage4 = usageFrom({ now, orders: [at('paid'), at('paid'), at('ready'), at('picked_up')] })
    assert.equal(dayAvailability([line(cake())], shop(), '2026-10-31', { now, pools: pools(), usage: usage4 }).windows[0].start, '09:15')
  })

  test('closest windows to a taken one', () => {
    const w = [{ start: '10:00', remaining: 1 }, { start: '10:15', remaining: 0 }, { start: '10:30', remaining: 2 }, { start: '10:45', remaining: 1 }]
    assert.deepEqual(closestWindows(w, '10:15').map((x) => x.start), ['10:00', '10:30'])
  })

  test('seasonal items only on the season pickup dates, only while pre-orders are open', () => {
    const season = { key: 'noel', preorderOpensAt: '2026-11-01T04:00:00.000Z', preorderClosesAt: '2026-12-20T04:00:00.000Z', pickupDates: [{ date: '2026-12-19T12:00:00.000Z' }, { date: '2026-12-24T12:00:00.000Z' }] }
    const buche = cake({ season })
    const s = shop({ ordering: { maxDaysAhead: 60 } })
    // The line reads the clock too: pin it, or the test fails once the real date passes preorderOpensAt.
    const before = bookableDays([productLine(buche, 0, 1, { now: local('2026-10-27', '10:00') })], s, { now: local('2026-10-27', '10:00'), pools: pools() })
    assert.equal(before.reason, 'season_closed')
    const open = bookableDays([productLine(buche, 0, 1, { now: local('2026-11-02', '10:00', '-05:00') })], s, { now: local('2026-11-02', '10:00', '-05:00'), pools: pools() })
    assert.deepEqual(open.days.map((d) => d.date), ['2026-12-19', '2026-12-24'])
  })
})

describe('product offer state (06 k)', () => {
  const now = local('2026-10-27', '10:00')

  test('instock and orderable online → InStock + « Disponible dès … »', () => {
    const st = productOfferState(cake(), shop(), now, { pools: pools() })
    assert.equal(st.state, 'disponible')
    assert.equal(st.schemaAvailability, 'https://schema.org/InStock')
    assert.equal(st.label, 'Disponible dès jeudi 29 oct.')
    assert.equal(st.orderable, true)
    assert.equal(productOfferState(cake(), shop(), now, { pools: pools(), locale: 'en' }).label, 'Ready Thursday, Oct 29')
  })

  test('ready labels: today, tomorrow, a day', () => {
    assert.equal(nb(readyLabel({ date: '2026-10-29', start: '14:15' }, local('2026-10-29', '10:07'))), 'Disponible dès aujourd’hui, 14 h 15')
    assert.equal(readyLabel({ date: '2026-10-30', start: '09:00' }, local('2026-10-29', '10:07')), 'Disponible dès demain')
    assert.equal(readyLabel({ date: '2026-11-01', start: '09:00' }, local('2026-10-29', '10:07')), 'Disponible dès dimanche 1er nov.')
  })

  test('missing hours → InStock with a visible marker, never a date', () => {
    const st = productOfferState(cake(), shop({ hours: [] }), now, { pools: pools() })
    assert.equal(st.schemaAvailability, 'https://schema.org/InStock')
    assert.equal(st.orderable, false)
    assert.match(st.label, /\[\[FACT NEEDED: heures/)
  })

  test('not flagged for online orders → in store only', () => {
    const st = productOfferState(cake({ onlineOrderable: false }), shop(), now)
    assert.deepEqual([st.label, st.reason, st.schemaAvailability], ['En boutique seulement', 'not_online', 'https://schema.org/InStoreOnly'])
  })

  test('pre-orders over → nothing to book, never « Précommande » nor in stock, before and after the last pickup day', () => {
    const season = { key: 'noel', preorderOpensAt: '2026-11-01T04:00:00.000Z', preorderClosesAt: '2026-12-18T22:00:00.000Z', pickupDates: [{ date: '2026-12-23T12:00:00.000Z' }, { date: '2026-12-24T12:00:00.000Z' }] }
    for (const day of ['2026-12-19', '2026-12-23', '2026-12-27', '2027-06-01']) {
      const st = productOfferState(cake({ season }), shop(), local(day, '10:00', '-05:00'), { pools: pools() })
      assert.deepEqual([st.orderable, st.label, st.reason, st.schemaAvailability], [false, null, 'season_closed', 'https://schema.org/SoldOut'], day)
    }
  })

  test('next year’s dates set, pre-orders not open yet → not « PreOrder » before that day, « PreOrder » from it', () => {
    const season = { key: 'noel', preorderOpensAt: '2027-11-02T04:00:00.000Z', preorderClosesAt: '2027-12-18T22:00:00.000Z', pickupDates: [{ date: '2027-12-23T12:00:00.000Z' }] }
    const on = (day) => productOfferState(cake({ season, everSold: false }), shop(), local(day, '10:00', '-04:00'), { pools: pools() })
    assert.deepEqual([on('2027-10-01').schemaAvailability, on('2027-10-01').orderable], ['https://schema.org/OutOfStock', false])
    assert.equal(on('2027-11-03').schemaAvailability, 'https://schema.org/PreOrder')
  })

  test('« Épuisé » → SoldOut, with its return date when set; it ends on its own', () => {
    const st = productOfferState(cake({ availability: 'soldout', soldOutUntil: '2026-10-29T12:00:00.000Z' }), shop(), now)
    assert.equal(st.schemaAvailability, 'https://schema.org/SoldOut')
    assert.equal(st.label, 'Épuisé · De retour le jeudi 29 oct.')
    const later = productOfferState(cake({ availability: 'soldout', soldOutUntil: '2026-10-29T12:00:00.000Z' }), shop(), local('2026-10-30', '10:00'), { pools: pools() })
    assert.equal(later.state, 'disponible')
    // No end date: sold out until the next opening after it was marked.
    const marked = cake({ availability: 'soldout', updatedAt: local('2026-10-29', '15:00').toISOString() })
    assert.equal(productOfferState(marked, shop(), local('2026-10-29', '16:00')).state, 'epuise_du_jour')
    assert.equal(productOfferState(marked, shop(), local('2026-10-30', '09:30'), { pools: pools() }).state, 'disponible')
  })

  test('returning seasonal item → BackOrder + date; never-sold item → PreOrder + date', () => {
    const back = productOfferState(cake({ availability: 'backorder', availabilityDate: '2026-12-19T12:00:00.000Z', everSold: true }), shop(), now)
    assert.deepEqual([back.state, back.schemaAvailability, back.availabilityDate, back.label], ['retour_saison', 'https://schema.org/BackOrder', '2026-12-19', 'De retour le samedi 19 déc.'])
    const fresh = productOfferState(cake({ availability: 'preorder', availabilityDate: '2026-12-19T12:00:00.000Z', everSold: false }), shop(), now)
    assert.deepEqual([fresh.state, fresh.schemaAvailability, fresh.label], ['nouveaute', 'https://schema.org/PreOrder', 'Précommande · disponible dès le samedi 19 déc.'])
  })

  test('a « preorder » product sold before is a BackOrder (06 corrects v0a)', () => {
    const st = productOfferState(cake({ availability: 'preorder', availabilityDate: '2026-12-19T12:00:00.000Z', everSold: true }), shop(), now)
    assert.equal(st.schemaAvailability, 'https://schema.org/BackOrder')
  })

  test('a dated state with no date shows a marker and no date', () => {
    const st = productOfferState(cake({ availability: 'backorder', everSold: true }), shop(), now)
    assert.equal(st.availabilityDate, null)
    assert.match(st.label, /FACT NEEDED/)
  })

  test('an in-sale seasonal item whose pickups are later takes the dated state from the season', () => {
    const season = { key: 'noel', preorderOpensAt: '2026-10-01T04:00:00.000Z', preorderClosesAt: '2026-12-20T04:00:00.000Z', pickupDates: [{ date: '2026-12-19T12:00:00.000Z' }] }
    const st = productOfferState(cake({ season, everSold: true }), shop({ ordering: { maxDaysAhead: 60 } }), now, { pools: pools() })
    assert.deepEqual([st.state, st.availabilityDate, st.orderable], ['retour_saison', '2026-12-19', true])
  })

  test('discontinued → Discontinued', () => {
    assert.equal(productOfferState(cake({ availability: 'discontinued' }), shop(), now).schemaAvailability, 'https://schema.org/Discontinued')
  })
})
