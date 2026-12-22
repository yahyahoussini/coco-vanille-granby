// lib/studio/glance: the numbers and lists of « d'un coup d'œil » on Aujourd'hui.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { prepList, piecesOf, topProducts, occasionsOf, nextDays, sketchOf, detailsRest, ageText, waitingOrder, longestWait } from '../../../src/lib/studio/glance.js'
import { ATELIER_COPY } from '../../../src/components/ordering/atelier-copy.js'
import { BANNED } from '../../../src/lib/copy-rules.js'

const order = (status, items, pickupDate = '2026-12-26T12:00:00.000Z') => ({ status, pickupDate, items })

describe('prepList', () => {
  test('one line per product and format, made pieces counted from ready and picked-up orders', () => {
    const rows = prepList([
      order('paid', [{ title: 'Paris-Brest', qty: 2 }, { title: 'Croissant', variantLabel: 'x6', qty: 1 }]),
      order('ready', [{ title: 'Paris-Brest', qty: 1, message: 'Bravo' }]),
      order('picked_up', [{ title: 'Croissant', variantLabel: 'x6', qty: 2 }]),
      order('cancelled', [{ title: 'Paris-Brest', qty: 9 }]),
      order('pending_payment', [{ title: 'Paris-Brest', qty: 9 }]),
    ])
    assert.deepEqual(
      rows.map((r) => [r.key, r.total, r.done, r.messages]),
      [
        ['Croissant · x6', 3, 2, 0],
        ['Paris-Brest', 3, 1, 1],
      ]
    )
    assert.deepEqual(piecesOf(rows), { total: 6, done: 3 })
  })
})

test('topProducts: pieces over the period, largest first, live orders only', () => {
  const top = topProducts([order('paid', [{ title: 'A', qty: 1 }, { title: 'B', qty: 4 }]), order('picked_up', [{ title: 'A', qty: 2 }]), order('cancelled', [{ title: 'C', qty: 50 }])])
  assert.deepEqual(top, [
    { title: 'B', qty: 4 },
    { title: 'A', qty: 3 },
  ])
})

test('occasionsOf: the customers’ words, grouped without case, most frequent first', () => {
  assert.deepEqual(occasionsOf([{ occasion: 'anniversaire' }, { occasion: 'Anniversaire ' }, { occasion: 'Baptême' }, { occasion: '' }]), [
    { label: 'Anniversaire', count: 2 },
    { label: 'Baptême', count: 1 },
  ])
})

test('nextDays: pickups and pieces per day, empty days kept', () => {
  const days = nextDays([order('paid', [{ title: 'A', qty: 3 }], '2026-12-23T00:00:00.000Z'), order('cancelled', [{ title: 'A', qty: 3 }], '2026-12-23T00:00:00.000Z')], '2026-12-22', 3)
  assert.deepEqual(days, [
    { iso: '2026-12-22', pickups: 0, pieces: 0 },
    { iso: '2026-12-23', pickups: 1, pieces: 3 },
    { iso: '2026-12-24', pickups: 0, pieces: 0 },
  ])
})

describe('the customer’s drawing from the site', () => {
  test('read back from the workshop’s line, French or English', () => {
    assert.deepEqual(sketchOf('Mon dessin dans l’atelier : forme deux étages, décor perles dorées, crème rose poudré.\nThème licorne'), { shape: 'deux', decor: 'perles', cream: '#f6d5dc' })
    assert.deepEqual(sketchOf('My drawing in the workshop: shape sheet, decoration raspberries, cream caramel.'), { shape: 'rect', decor: 'framboises', cream: '#e3c39d' })
    assert.equal(sketchOf('Juste un gâteau au chocolat'), null)
    assert.equal(detailsRest('Mon dessin dans l’atelier : forme rond, décor fraises, crème vanille.\nThème licorne'), 'Thème licorne')
  })
})

test('ageText', () => {
  const now = new Date('2026-12-21T12:00:00Z')
  assert.equal(ageText('2026-12-21T11:40:00Z', now), 'reçue à l’instant')
  assert.equal(ageText('2026-12-21T09:00:00Z', now), 'reçue il y a 3 h')
  assert.equal(ageText('2026-12-19T09:00:00Z', now), 'reçue il y a 2 jours')
})

test('sketchOf reads the line the atelier writes today', () => {
  for (const c of [ATELIER_COPY.fr, ATELIER_COPY.en]) {
    const line = c.detailsLine({ shape: c.shapeWord.deux, decor: c.decors[2][1].toLowerCase(), cream: c.creams[1][1].toLowerCase() })
    assert.deepEqual(sketchOf(`${line}\nThème licorne`), { shape: 'deux', decor: 'perles', cream: '#f6d5dc' })
    assert.equal(detailsRest(`${line}\nThème licorne`), 'Thème licorne')
  }
})

test('waitingOrder: nearest pickup first, then the oldest request; soon = within 3 days', () => {
  const rows = waitingOrder(
    [
      { id: 1, eventDate: '2027-01-20T12:00:00Z', createdAt: '2026-12-01T10:00:00Z' },
      { id: 2, eventDate: '2026-12-23T12:00:00Z', createdAt: '2026-12-21T10:00:00Z' },
      { id: 3, eventDate: '2026-12-23T12:00:00Z', createdAt: '2026-12-20T10:00:00Z' },
    ],
    '2026-12-22',
  )
  assert.deepEqual(rows.map((r) => r.id), [3, 2, 1])
  assert.deepEqual(rows.map((r) => r.soon), [true, true, false])
  assert.equal(Math.round(longestWait(rows, new Date('2026-12-22T10:00:00Z'))), 21 * 24)
})

test('prepList: an order never picked up was made, so it is not left to bake', () => {
  const rows = prepList([{ status: 'not_picked_up', items: [{ title: 'Paris-Brest', qty: 2 }] }])
  assert.equal(rows[0].done, 2)
})

test('the atelier never writes a banned word (weddings are frozen, no superlatives…)', () => {
  const strings = []
  const walk = (v) => (typeof v === 'string' ? strings.push(v) : typeof v === 'function' ? strings.push(String(v)) : v && typeof v === 'object' ? Object.values(v).forEach(walk) : null)
  walk(ATELIER_COPY)
  for (const [re, why] of BANNED) for (const text of strings) assert.doesNotMatch(text, re, `${why}: ${text}`)
})
