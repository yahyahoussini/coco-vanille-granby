// « D'un coup d'œil » (Aujourd'hui, Dec 2026): what the shop needs to see first, in plain words. Three big numbers,
// what to prepare today by product, the custom cakes waiting for a price (with the customer's drawing), what people
// ask for most, and the next days. Pure helpers here (unit-tested) plus the reads, with the person's own access rules.
import { addDays, dayBounds, dayOf } from './time.js'
import { ordersBetween } from './orders.js'
import { canSee, redactRequest } from './roles.js'
import { ANSWER_HOURS } from '../ordering/requests.js'

const LIVE = ['paid', 'ready', 'not_picked_up', 'picked_up']
// Made already: ready, picked up, or made and never picked up (« Non récupérée » is not something left to bake).
const DONE = ['ready', 'picked_up', 'not_picked_up']
const label = (i) => `${i.title}${i.variantLabel ? ` · ${i.variantLabel}` : ''}`

// À préparer: one line per product and format, with how many are already made (orders marked ready or picked up).
export function prepList(orders = []) {
  const map = new Map()
  for (const o of orders) {
    if (!LIVE.includes(o.status)) continue
    for (const i of o.items || []) {
      const key = label(i)
      const row = map.get(key) || {
        key,
        title: i.title,
        variant: i.variantLabel || '',
        total: 0,
        done: 0,
        messages: 0,
      }
      row.total += i.qty || 0
      if (DONE.includes(o.status)) row.done += i.qty || 0
      if (i.message) row.messages += 1
      map.set(key, row)
    }
  }
  return [...map.values()].sort((a, b) => b.total - a.total || a.key.localeCompare(b.key, 'fr'))
}

export const piecesOf = (list) =>
  list.reduce((s, r) => ({ total: s.total + r.total, done: s.done + r.done }), {
    total: 0,
    done: 0,
  })

// Ce que les gens veulent: products by pieces ordered over the period, largest first.
export function topProducts(orders = [], limit = 6) {
  const map = new Map()
  for (const o of orders) {
    if (!LIVE.includes(o.status)) continue
    for (const i of o.items || []) map.set(i.title, (map.get(i.title) || 0) + (i.qty || 0))
  }
  return [...map.entries()]
    .map(([title, qty]) => ({ title, qty }))
    .sort((a, b) => b.qty - a.qty || a.title.localeCompare(b.title, 'fr'))
    .slice(0, limit)
}

const cap = (s) => (s ? s[0].toLocaleUpperCase('fr-CA') + s.slice(1) : s)

// The occasions written in the cake requests (« anniversaire », « Anniversaire » and « Birthday » stay apart:
// the words are the customers'), most frequent first.
export function occasionsOf(requests = [], limit = 5) {
  const map = new Map()
  for (const r of requests) {
    const k = String(r.occasion || '').trim()
    if (!k) continue
    const key = k.toLocaleLowerCase('fr-CA')
    const row = map.get(key) || { label: cap(k), count: 0 }
    row.count += 1
    map.set(key, row)
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'fr')).slice(0, limit)
}

// The next days: pickups and pieces per day, so a busy Saturday shows on Tuesday.
export function nextDays(orders = [], fromISO, days = 7) {
  const out = Array.from({ length: days }, (_, k) => ({
    iso: addDays(fromISO, k),
    pickups: 0,
    pieces: 0,
  }))
  const at = new Map(out.map((d) => [d.iso, d]))
  for (const o of orders) {
    if (!LIVE.includes(o.status)) continue
    const d = at.get(dayOf(o.pickupDate))
    if (!d) continue
    d.pickups += 1
    d.pieces += (o.items || []).reduce((s, i) => s + (i.qty || 0), 0)
  }
  return out
}

// The customer's drawing, read back from the line the site's cake workshop writes into « details »
// (ordering/CakeAtelier.js): « Mon dessin dans l’atelier : forme rond, décor perles dorées, crème vanille. »
const SHAPES = {
  rond: 'rond',
  round: 'rond',
  rectangle: 'rect',
  sheet: 'rect',
  'deux étages': 'deux',
  'two tiers': 'deux',
}
const DECORS = {
  framboises: 'framboises',
  raspberries: 'framboises',
  fraises: 'fraises',
  strawberries: 'fraises',
  'perles dorées': 'perles',
  'gold pearls': 'perles',
  'rosaces de crème': 'rosaces',
  'cream rosettes': 'rosaces',
  'copeaux blancs': 'copeaux',
  'white curls': 'copeaux',
}
const CREAMS = {
  vanille: '#fffaf0',
  vanilla: '#fffaf0',
  'rose poudré': '#f6d5dc',
  'dusty pink': '#f6d5dc',
  'bleu tendre': '#dbe7f2',
  'soft blue': '#dbe7f2',
  caramel: '#e3c39d',
}
export function sketchOf(details = '') {
  const m = String(details || '').match(/(?:forme|shape)\s*:?\s*([^,]+), (?:décor|decoration)\s*:?\s*([^,]+), (?:crème|cream)\s*:?\s*([^.\n]+)/i)
  if (!m) return null
  const shape = SHAPES[m[1].trim().toLowerCase()]
  const decor = DECORS[m[2].trim().toLowerCase()]
  const cream = CREAMS[m[3].trim().toLowerCase()]
  return shape && decor && cream ? { shape, decor, cream } : null
}
// The rest of « details », without the drawing's line.
export const detailsRest = (details = '') =>
  String(details || '')
    .split('\n')
    .filter((l) => !/^(Mon dessin dans l’atelier|My drawing in the workshop)/.test(l))
    .join(' ')
    .trim()

// The custom cakes waiting for a price, the nearest pickup day first (then the oldest request): a cake for tomorrow
// must not sit behind one for next month. `soon` marks a pickup within 3 days.
export function waitingOrder(requests = [], today = '') {
  const soonUntil = today ? addDays(today, 3) : ''
  return [...requests]
    .sort((a, b) => String(dayOf(a.eventDate) || '9999').localeCompare(String(dayOf(b.eventDate) || '9999')) || String(a.createdAt).localeCompare(String(b.createdAt)))
    .map((r) => ({ ...r, soon: Boolean(soonUntil && r.eventDate && dayOf(r.eventDate) <= soonUntil) }))
}

// The longest wait among them, in hours (the colour of the number turns red past the promised answer time).
export const longestWait = (requests = [], now = new Date()) => requests.reduce((h, r) => Math.max(h, (new Date(now) - new Date(r.createdAt)) / 3600000), 0)

// Hours since a request came in, for « reçue il y a 3 h ».
export function ageText(createdAt, now = new Date()) {
  const h = Math.max(0, Math.floor((new Date(now) - new Date(createdAt)) / 3600000))
  if (h < 1) return 'reçue à l’instant'
  if (h < 24) return `reçue il y a ${h} h`
  const d = Math.floor(h / 24)
  return `reçue il y a ${d} jour${d > 1 ? 's' : ''}`
}

// ---------- reads ----------
export async function glanceData(ctx, { today, todayOrders, now = new Date() }) {
  const seesRequests = canSee(ctx.user, 'demandes')
  const [upcoming, month, open, recent] = await Promise.all([
    ordersBetween(ctx, addDays(today, 1), addDays(today, 7), {
      statuses: LIVE,
    }),
    ordersBetween(ctx, addDays(today, -30), today, {
      statuses: LIVE,
      limit: 1000,
    }),
    seesRequests
      ? ctx.payload
          .find({
            collection: 'requests',
            where: { status: { equals: 'new' } },
            sort: 'createdAt',
            limit: 50,
            depth: 0,
            ...ctx.as,
          })
          .then((r) => ({ docs: r.docs.map((d) => redactRequest(d, ctx.user)), total: r.totalDocs ?? r.docs.length }))
      : { docs: [], total: 0 },
    seesRequests
      ? ctx.payload
          .find({
            collection: 'requests',
            where: {
              createdAt: {
                greater_than_equal: dayBounds(addDays(today, -30)).from,
              },
            },
            limit: 500,
            depth: 0,
            ...ctx.as,
          })
          .then((r) => r.docs)
      : [],
  ])
  const prep = prepList(todayOrders)
  return {
    seesRequests,
    prep,
    pieces: piecesOf(prep),
    waiting: waitingOrder(open.docs, today),
    waitingTotal: open.total,
    oldest: open.docs[0] ? ageText(open.docs[0].createdAt, now) : null,
    overdue: longestWait(open.docs, now) >= ANSWER_HOURS,
    top: topProducts(month),
    occasions: occasionsOf(recent),
    next: nextDays(upcoming, addDays(today, 1), 7),
  }
}
