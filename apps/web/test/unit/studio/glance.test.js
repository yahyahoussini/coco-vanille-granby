// lib/studio/glance: the numbers and lists of « d'un coup d'œil » on Aujourd'hui.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { prepList, piecesOf, topProducts, occasionsOf, nextDays, sketchOf, detailsRest, ageText } from '../../../src/lib/studio/glance.js'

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
