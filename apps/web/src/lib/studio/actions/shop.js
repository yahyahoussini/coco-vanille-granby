// Boutique & heures actions (16 §3.6): busy mode, online pause, exceptional closure (effects preview, textos
// after a 60 s grace), regular hours, special days, capacity ± per day, the online reservation settings and the season's
// dates. Studio never closes the shop by itself.
import { capacityLimit } from '../../ordering/capacity.js'
import { enqueueMessage, cancelQueued } from '../../messaging/queue.js'
import { senderFacts } from '../../messaging/templates.js'
import { localParts, addDays, closingOf, zonedTime, toMinutes, dayOf, shortDay, clockFr, dayBounds, hoursFor, WEEKDAYS } from '../time.js'
import { whenFr, plural } from '../format.js'
import { sentence } from '../audit.js'
import { studioSms } from '../texts.js'
import { closurePlan, affectedOrders, ordersToMove, withPhone, CLOSURE_LABEL, CLOSURE_MARK, CLOSURE_UNDONE } from '../closure.js'
import { refuse, str, int, holdMessages, textsLeave } from './util.js'

const SYS = { overrideAccess: true, depth: 0 }
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/
const REASON_FR = { tempete: 'tempête', maladie: 'maladie', bris: 'bris', autre: 'autre raison' }

const readShop = (ctx) => ctx.payload.findGlobal({ slug: 'shop', locale: 'fr', depth: 0, ...ctx.as })
const writeShop = (ctx, data) => ctx.payload.updateGlobal({ slug: 'shop', locale: 'fr', data, depth: 0, ...ctx.write })
const restoreShop = (ctx, data) => ctx.payload.updateGlobal({ slug: 'shop', locale: 'fr', data, ...SYS, context: { studioAudited: true } })

// « Annuler » on special days puts back only the days that change touched: a colleague's day saved meanwhile stays.
async function restoreDays(ctx, before, days) {
  const touched = (d) => days.includes(dayOf(d.date))
  const rows = [...((await readShop(ctx)).specialDays || []).filter((d) => !touched(d)), ...(before || []).filter(touched)]
  rows.sort((a, b) => String(a.date).localeCompare(String(b.date)))
  await restoreShop(ctx, { specialDays: rows })
}

// Undoable shop toggles share one shape: write `next`, keep `before` for « Annuler ».
const toggle = (field, describe) => ({
  undoSeconds: 30,
  async run(ctx, input) {
    const shop = await readShop(ctx)
    const { next, message, what } = describe(shop, input, ctx)
    await writeShop(ctx, { [field]: next })
    return { entity: 'shop', entityId: field, before: { [field]: shop[field] || null }, after: { [field]: next }, summary: sentence(ctx.user, ctx.device, what, ctx.now), message }
  },
  async undo(ctx, entry) {
    await restoreShop(ctx, { [field]: entry.before?.[field] ?? null })
    return { message: 'Annulé · comme avant.' }
  },
})

// « Jusqu'à : la fermeture · 14 h · … » for busy mode and pause.
function untilFrom(shop, input, now) {
  const today = localParts(now).iso
  const v = str(input.until, 16)
  if (v === 'fermeture' || !v) {
    // Today's closing; once it has passed, the closing of the next open day.
    for (let i = 0; i < 14; i++) {
      const d = addDays(today, i)
      const closes = closingOf({ ...shop, closure: null }, d)
      if (closes && zonedTime(d, closes).getTime() > now.getTime()) return zonedTime(d, closes)
    }
    return zonedTime(addDays(today, 1), '00:00')
  }
  if (v === '1h') return new Date(now.getTime() + 3600000)
  if (v === 'demain') return zonedTime(addDays(today, 1), '00:00')
  if (HHMM.test(v)) {
    const at = zonedTime(today, v)
    if (at.getTime() <= now.getTime()) refuse('time_past', 'Cette heure est déjà passée.', 422)
    return at
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return zonedTime(addDays(v, 1), '00:00')
  refuse('until', 'Choisissez jusqu’à quand.', 422)
}

async function facts(payload) {
  return senderFacts(await payload.findGlobal({ slug: 'business', locale: 'fr', ...SYS }))
}

// « à appeler : 2 clients (commandes 1042, 1043) »
const reachLine = (how, orders) => `${how} : ${plural(orders.length, 'client', 'clients')} (${orders.length > 1 ? 'commandes' : 'commande'} ${orders.slice(0, 8).map((o) => o.number).join(', ')}${orders.length > 8 ? '…' : ''})`

async function ordersIn(ctx, fromISO, toISO) {
  const res = await ctx.payload.find({
    collection: 'orders',
    where: { and: [{ pickupDate: { greater_than_equal: dayBounds(fromISO).from } }, { pickupDate: { less_than: dayBounds(toISO).to } }, { status: { in: ['paid', 'ready'] } }] },
    limit: 500,
    depth: 0,
    ...ctx.as,
  })
  return res.docs
}

// Orders already booked that a change of hours leaves out. Said at once, then kept on Boutique & heures (ordersToMove);
// no text leaves for these: the team calls.
async function leftOut(ctx, before, after, fromISO, toISO) {
  const orders = await ordersIn(ctx, fromISO, toISO)
  const already = new Set(ordersToMove(orders, before, ctx.now).map((o) => o.id))
  const left = ordersToMove(orders, after, ctx.now).filter((o) => !already.has(o.id))
  return { numbers: left.map((o) => o.number), said: left.length ? ` · ${reachLine('à appeler', left)}` : '', data: left.length ? { link: { href: '/boutique/#a-appeler', label: 'Voir la liste' } } : undefined }
}

export const shopActions = {
  // « Délai allongé »: +30 min · +1 h · Pour demain, until closing / a time (16a P7). Paid orders untouched.
  'shop.busy': toggle('busy', (shop, input, ctx) => {
    const now = ctx.now
    let minutes = int(input.minutes)
    let until = untilFrom(shop, input, now)
    if (input.minutes === 'demain') {
      // Nothing more today online: the next slots start tomorrow.
      until = zonedTime(addDays(localParts(now).iso, 1), '00:00')
      minutes = Math.ceil((until.getTime() - now.getTime()) / 60000)
    }
    if (!(minutes > 0 && minutes <= 24 * 60)) refuse('minutes', 'Choisissez le délai.', 422)
    const label = input.minutes === 'demain' ? 'commandes en ligne pour demain' : minutes % 60 === 0 ? `${minutes / 60} h` : `${minutes} min`
    return {
      next: { extraMinutes: minutes, until: until.toISOString() },
      what: `a allongé le délai (${label}) jusqu’à ${whenFr(until, now)}`,
      message: input.minutes === 'demain' ? `En ligne : prochaines cueillettes demain · jusqu’à ${whenFr(until, now)}` : `Délai allongé de ${label} jusqu’à ${whenFr(until, now)}`,
    }
  }),

  'shop.busyStop': toggle('busy', () => ({ next: { extraMinutes: 0, until: null }, what: 'a arrêté le délai allongé', message: 'Délai normal rétabli.' })),

  // « Pause en ligne »: 1 h · Reste de la journée · Jusqu'à… Paid orders stay planned (10 §13).
  'shop.pause': toggle('onlinePause', (shop, input, ctx) => {
    const until = untilFrom(shop, input, ctx.now)
    return { next: { active: true, until: until.toISOString() }, what: `a mis les commandes en ligne en pause jusqu’à ${whenFr(until, ctx.now)}`, message: `Commandes en ligne en pause jusqu’à ${whenFr(until, ctx.now)} · les commandes déjà confirmées restent prévues` }
  }),

  'shop.resume': toggle('onlinePause', () => ({ next: { active: false, until: null }, what: 'a repris les commandes en ligne', message: 'Commandes en ligne reprises.' })),

  'shop.reopen': {
    undoSeconds: 30,
    async run(ctx) {
      const shop = await readShop(ctx)
      if (!shop.closure?.active) refuse('not_closed', 'La boutique n’est pas en fermeture exceptionnelle.', 409)
      await writeShop(ctx, { closure: { active: false, reason: null, until: null } })
      return { entity: 'shop', entityId: 'closure', before: { closure: shop.closure }, after: { closure: { active: false } }, summary: sentence(ctx.user, ctx.device, 'a rouvert la boutique', ctx.now), message: 'Boutique rouverte · commandes en ligne selon les heures habituelles.' }
    },
    async undo(ctx, entry) {
      await restoreShop(ctx, { closure: entry.before.closure })
      return { message: 'Annulé · la fermeture reste en place.' }
    },
  },

  // F8: reason + duration, effects preview on the screen, then: banner, online off, Google task, textos after 60 s. While
  // no text leaves, none is queued: the answer says whom to call, and Boutique & heures keeps the list (ordersToMove).
  'shop.closure': {
    undoSeconds: 60,
    async run(ctx, input) {
      const reason = ['tempete', 'maladie', 'bris', 'autre'].includes(input.reason) ? input.reason : null
      if (!reason) refuse('reason_required', 'Choisissez pourquoi.', 422)
      const shop = await readShop(ctx)
      const plan = closurePlan(shop, input.duree, { now: ctx.now, date: str(input.date, 10) })
      if (plan.error) refuse(plan.error, { date_required: 'Choisissez la date de réouverture.', date_past: 'Cette date est passée.', date_far: 'Plus de 60 jours : passez par l’agence.', duration_required: 'Choisissez combien de temps.' }[plan.error], 422)
      const orders = affectedOrders(await ordersIn(ctx, plan.firstDay, plan.lastDay), plan, ctx.now)
      const before = { closure: shop.closure || null, specialDays: shop.specialDays || [] }
      if (plan.mode === 'special') {
        const rows = (shop.specialDays || []).filter((d) => dayOf(d.date) !== plan.firstDay)
        rows.push({ date: `${plan.firstDay}T12:00:00.000Z`, label: CLOSURE_LABEL, state: 'closed', opens: null, closes: null })
        await writeShop(ctx, { specialDays: rows })
      } else {
        await writeShop(ctx, { closure: { active: true, reason, until: plan.until.toISOString(), message: null } })
      }
      // Each affected order says so in its history, so the worker never marks it « Non récupérée ».
      const byText = textsLeave()
      for (const o of orders) {
        const note = `${CLOSURE_LABEL} (${REASON_FR[reason]}) : ${!o.customer?.phone ? 'client à joindre' : byText ? 'texto au client' : 'client à appeler'} pour une autre date ou une annulation`
        await ctx.payload.update({ collection: 'orders', id: o.id, data: { timeline: [...(o.timeline || []), { at: ctx.now.toISOString(), status: o.status, by: ctx.user.id, source: 'studio', note, reason: CLOSURE_MARK }] }, ...SYS })
      }
      const f = await facts(ctx.payload)
      const messages = []
      for (const o of byText ? withPhone(orders) : []) {
        const m = await enqueueMessage(ctx.payload, { channel: 'sms', template: 'closure', to: o.customer.phone, language: o.locale || o.customer.language, orderId: o.id, body: studioSms('closure', o.locale || o.customer?.language, { number: o.number, day: dayOf(o.pickupDate), phone: f.phone }) })
        if (m) messages.push(m)
      }
      await holdMessages(ctx.payload, messages, ctx.undoUntil)
      const toReach = byText ? orders.filter((o) => !o.customer?.phone) : orders
      const told = [messages.length && `les textos partent dans 60 s (${plural(messages.length, 'client', 'clients')})`, toReach.length && reachLine(byText ? 'à joindre' : 'à appeler', toReach)].filter(Boolean)
      const span = plan.mode === 'special' ? `le ${shortDay(plan.firstDay)}` : `jusqu’à ${whenFr(plan.until, ctx.now)}`
      return {
        entity: 'shop',
        entityId: 'closure',
        before,
        after: { mode: plan.mode, reason, firstDay: plan.firstDay, lastDay: plan.lastDay, until: plan.until.toISOString(), orders: orders.map((o) => o.number), texted: messages.length },
        summary: sentence(ctx.user, ctx.device, `a fermé la boutique ${span} (${REASON_FR[reason]}), ${byText ? plural(messages.length, 'texto', 'textos') : plural(orders.length, 'client à appeler', 'clients à appeler')}`, ctx.now),
        message: `Boutique fermée ${span} · ${told.join(' · ') || 'aucun client à prévenir'} · Google : à faire à la main (1 min)`,
        data: { texted: messages.length, orders: orders.length, ...(toReach.length ? { link: { href: '/boutique/#a-appeler', label: 'Voir la liste' } } : {}) },
      }
    },
    async undo(ctx, entry) {
      // A closure that only extended another one: the first comes back, and its orders stay to settle.
      const c = entry.before.closure
      const still = Boolean(c?.active && (!c.until || new Date(c.until).getTime() > ctx.now.getTime()))
      for (const number of entry.after?.orders || []) {
        const r = await ctx.payload.find({ collection: 'orders', where: { number: { equals: number } }, limit: 1, ...SYS })
        const o = r.docs[0]
        if (!o) continue
        await cancelQueued(ctx.payload, { orderId: o.id, template: 'closure' })
        if (still && (!c.until || dayOf(o.pickupDate) < localParts(c.until).iso)) continue
        await ctx.payload.update({ collection: 'orders', id: o.id, data: { timeline: [...(o.timeline || []), { at: ctx.now.toISOString(), status: o.status, by: ctx.user.id, source: 'studio', note: 'Fermeture annulée : la cueillette reste prévue', reason: CLOSURE_UNDONE }] }, ...SYS })
      }
      if (entry.after?.mode === 'special') await restoreDays(ctx, entry.before.specialDays, [entry.after.firstDay])
      else await restoreShop(ctx, { closure: entry.before.closure || { active: false, reason: null, until: null } })
      return { message: still ? 'Annulé · la fermeture précédente reste en place.' : 'Annulé · la boutique reste ouverte, aucun texto n’est parti.' }
    },
  },

  // Regular hours (one form with the sticky save bar). Empty week = hours unknown ([[FACT NEEDED]]).
  'shop.hours': {
    undoSeconds: 30,
    async run(ctx, input) {
      const shop = await readShop(ctx)
      const hours = []
      for (const day of WEEKDAYS) {
        if (!input[`open_${day}`]) continue
        const opens = str(input[`opens_${day}`], 5)
        const closes = str(input[`closes_${day}`], 5)
        if (!HHMM.test(opens) || !HHMM.test(closes) || toMinutes(opens) >= toMinutes(closes)) refuse('hours_invalid', `Heures invalides le ${dayFr(day)} : l’ouverture doit précéder la fermeture.`, 422)
        hours.push({ day, opens, closes })
      }
      await writeShop(ctx, { hours })
      const today = localParts(ctx.now).iso
      const left = await leftOut(ctx, shop, { ...shop, hours }, today, addDays(today, 400))
      return {
        entity: 'shop',
        entityId: 'hours',
        before: { hours: (shop.hours || []).map(({ day, opens, closes }) => ({ day, opens, closes })) },
        after: { hours, orders: left.numbers },
        summary: sentence(ctx.user, ctx.device, 'a modifié les heures habituelles', ctx.now),
        message: hours.length ? `Heures enregistrées · le site et ses données sont à jour${left.said} · Google : à faire à la main` : 'Heures retirées · le site affiche « à confirmer »',
        data: left.data,
      }
    },
    async undo(ctx, entry) {
      await restoreShop(ctx, { hours: entry.before.hours })
      return { message: 'Annulé · les heures d’avant sont remises.' }
    },
  },

  // One special day: Ouvert (regular hours) · Fermé · Heures spéciales. Holidays stay « à confirmer » until tapped (G18).
  // One day; « Fermé » also takes a last day (`to`), for a holiday: the days already closed in it stay as they are.
  'shop.special': {
    undoSeconds: 30,
    async run(ctx, input) {
      const date = str(input.date, 10)
      if (!ISO_DAY.test(date)) refuse('date', 'Choisissez une date.', 422)
      const state = ['open', 'closed', 'special', 'remove'].includes(input.state) ? input.state : null
      if (!state) refuse('state', 'Choisissez Ouvert, Fermé ou Heures spéciales.', 422)
      const to = (state === 'closed' && str(input.to, 10)) || date
      if (!ISO_DAY.test(to) || to < date) refuse('date', 'Le dernier jour doit venir après le premier.', 422)
      if (to < localParts(ctx.now).iso) refuse('date_past', 'Ce jour est déjà passé.', 422)
      if (to > addDays(date, 60)) refuse('date_far', 'Au plus 60 jours à la fois.', 422)
      const opens = str(input.opens, 5)
      const closes = str(input.closes, 5)
      if (state === 'special' && (!HHMM.test(opens) || !HHMM.test(closes) || toMinutes(opens) >= toMinutes(closes))) refuse('hours_invalid', 'Indiquez l’heure d’ouverture et de fermeture.', 422)
      const shop = await readShop(ctx)
      const days = []
      for (let d = date; d <= to; d = addDays(d, 1)) {
        const { intervals, source } = hoursFor(shop, d)
        if (to === date || intervals.length || source === 'unknown') days.push(d)
      }
      if (!days.length) refuse('already_closed', 'La boutique est déjà fermée ces jours-là.', 422)
      const rowFor = (day) => {
        const existing = (shop.specialDays || []).find((d) => dayOf(d.date) === day)
        return { ...(existing?.id ? { id: existing.id } : {}), date: `${day}T12:00:00.000Z`, label: str(input.label, 80) || existing?.label || null, state, opens: state === 'special' ? opens : null, closes: state === 'special' ? closes : null }
      }
      const rows = [...(shop.specialDays || []).filter((d) => !days.includes(dayOf(d.date))), ...(state === 'remove' ? [] : days.map(rowFor))]
      rows.sort((a, b) => String(a.date).localeCompare(String(b.date)))
      await writeShop(ctx, { specialDays: rows })
      const left = await leftOut(ctx, shop, { ...shop, specialDays: rows }, days[0], days.at(-1))
      const when = to === date ? shortDay(date) : `du ${shortDay(date)} au ${shortDay(to)}`
      const word = { open: 'ouvert (heures habituelles)', closed: 'fermé', special: `ouvert ${clockFr(opens)} – ${clockFr(closes)}`, remove: 'retiré des jours spéciaux' }[state]
      return {
        entity: 'shop',
        entityId: `special:${date}`,
        before: { specialDays: shop.specialDays || [] },
        after: { date, ...(to === date ? {} : { to, days }), state, opens: opens || null, closes: closes || null, orders: left.numbers },
        summary: sentence(ctx.user, ctx.device, `a mis ${to === date ? `le ${when}` : when} : ${word}`, ctx.now),
        message: `${when.replace(/^d/, 'D')} : ${word} · le site est à jour${left.said} · Google : à faire à la main`,
        data: left.data,
      }
    },
    async undo(ctx, entry) {
      await restoreDays(ctx, entry.before.specialDays, entry.after.days || [entry.after.date])
      return { message: 'Annulé.' }
    },
  },

  // Online reservation: on or off, the cut-off for the next day, the pickup windows, how far ahead, and how many items
  // each family can make per day.
  'shop.ordering': {
    undoSeconds: 30,
    async run(ctx, input) {
      const shop = await readShop(ctx)
      const cutoff = str(input.cutoff, 5)
      if (!HHMM.test(cutoff)) refuse('cutoff', 'Indiquez l’heure limite (ex. 14:00).', 422)
      const windowMinutes = int(input.windowMinutes)
      if (![15, 30, 60].includes(windowMinutes)) refuse('window', 'Choisissez la durée d’une plage.', 422)
      const maxPerWindow = int(input.maxPerWindow)
      if (!(maxPerWindow >= 1 && maxPerWindow <= 50)) refuse('per_window', 'Commandes par plage : de 1 à 50.', 422)
      const maxDaysAhead = int(input.maxDaysAhead)
      if (!(maxDaysAhead >= 1 && maxDaysAhead <= 365)) refuse('days_ahead', 'Jours d’avance : de 1 à 365.', 422)
      const enabled = input.enabled === 'on' || input.enabled === 'true'
      const pools = (await ctx.payload.find({ collection: 'capacity-pools', limit: 20, depth: 0, ...ctx.as })).docs
      const before = { ordering: shop.ordering || {}, pools: pools.map((p) => ({ id: p.id, defaultPerDay: p.defaultPerDay ?? null })) }
      const caps = pools.map((p) => {
        const raw = str(input[`cap_${p.productionCategory}`], 5)
        const n = raw === '' ? null : int(raw)
        if (raw !== '' && !(n >= 0 && n <= 10000)) refuse('capacity', 'Capacité par jour invalide.', 422)
        return { id: p.id, defaultPerDay: n }
      })
      await writeShop(ctx, { ordering: { ...(shop.ordering || {}), enabled, nextDayCutoff: cutoff, windowMinutes, maxPerWindow, maxDaysAhead } })
      for (const c of caps) await ctx.payload.update({ collection: 'capacity-pools', id: c.id, data: { defaultPerDay: c.defaultPerDay }, depth: 0, ...ctx.write })
      return {
        entity: 'shop',
        entityId: 'ordering',
        before,
        after: { enabled, nextDayCutoff: cutoff, windowMinutes, maxPerWindow, maxDaysAhead, pools: caps },
        summary: sentence(ctx.user, ctx.device, `a réglé la commande en ligne (${enabled ? 'ouverte' : 'fermée'})`, ctx.now),
        message: enabled ? 'Commande en ligne enregistrée · le site suit aussitôt.' : 'Commande en ligne fermée · le site invite à appeler la boutique.',
      }
    },
    async undo(ctx, entry) {
      await restoreShop(ctx, { ordering: entry.before.ordering })
      for (const p of entry.before.pools || []) await ctx.payload.update({ collection: 'capacity-pools', id: p.id, data: { defaultPerDay: p.defaultPerDay }, ...SYS, context: { studioAudited: true } })
      return { message: 'Annulé · réglages d’avant remis.' }
    },
  },

  // Bûches de Noël: when pre-orders open and close, and the pickup days.
  'shop.season': {
    undoSeconds: 30,
    async run(ctx, input) {
      const res = await ctx.payload.find({ collection: 'seasons', where: { key: { equals: str(input.key, 40) || 'noel' } }, limit: 1, depth: 0, ...ctx.as })
      const season = res.docs[0]
      if (!season) refuse('season', 'Cette saison n’existe pas encore.', 404)
      const ISO = /^\d{4}-\d{2}-\d{2}$/
      const opens = str(input.opens, 10)
      const closes = str(input.closes, 10)
      if (!ISO.test(opens) || !ISO.test(closes) || closes < opens) refuse('dates', 'Indiquez l’ouverture et la fermeture des précommandes, dans cet ordre.', 422)
      const pickups = [].concat(input.pickup ?? []).map((d) => str(d, 10)).filter(Boolean)
      if (pickups.some((d) => !ISO.test(d))) refuse('dates', 'Une date de cueillette n’est pas valide.', 422)
      if (!pickups.length) refuse('dates', 'Gardez au moins une date de cueillette.', 422)
      const data = { preorderOpensAt: zonedTime(opens, '00:00').toISOString(), preorderClosesAt: zonedTime(closes, '23:59').toISOString(), pickupDates: [...new Set(pickups)].sort().map((d) => ({ date: `${d}T12:00:00.000Z` })) }
      await ctx.payload.update({ collection: 'seasons', id: season.id, data, depth: 0, ...ctx.write })
      return {
        entity: 'seasons',
        entityId: season.id,
        before: { preorderOpensAt: season.preorderOpensAt, preorderClosesAt: season.preorderClosesAt, pickupDates: (season.pickupDates || []).map(({ date }) => ({ date })) },
        after: data,
        summary: sentence(ctx.user, ctx.device, 'a changé les dates des bûches', ctx.now),
        message: 'Dates des bûches enregistrées · la page des bûches suit aussitôt. Relisez aussi leurs réponses dans Infos du site à compléter.',
      }
    },
    async undo(ctx, entry) {
      await ctx.payload.update({ collection: 'seasons', id: entry.entityId, data: entry.before, ...SYS, context: { studioAudited: true } })
      return { message: 'Annulé · dates d’avant remises.' }
    },
  },

  // Capacity ± for one day: a date override on the category's pool (the default is set above).
  'capacity.adjust': {
    undoSeconds: 30,
    async run(ctx, input) {
      const category = str(input.category, 40)
      const date = str(input.date, 10)
      const delta = int(input.delta)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || ![1, -1].includes(delta)) refuse('input', 'Choix invalide.', 422)
      const res = await ctx.payload.find({ collection: 'capacity-pools', where: { productionCategory: { equals: category } }, limit: 1, depth: 0, ...ctx.as })
      const pool = res.docs[0]
      const limit = pool ? capacityLimit([pool], category, date) : null
      if (limit === null) refuse('capacity_missing', 'La capacité par jour n’est pas réglée pour cette catégorie : à régler dans « Avancé ».', 409)
      const next = Math.max(0, limit + delta)
      const overrides = (pool.overrides || []).filter((o) => dayOf(o.date) !== date).map(({ id, date: d, capacity }) => ({ id, date: d, capacity }))
      overrides.push({ date: `${date}T12:00:00.000Z`, capacity: next })
      await ctx.payload.update({ collection: 'capacity-pools', id: pool.id, data: { overrides }, depth: 0, ...ctx.write })
      return {
        entity: 'capacity-pools',
        entityId: pool.id,
        before: { overrides: pool.overrides || [] },
        after: { date, capacity: next },
        summary: sentence(ctx.user, ctx.device, `a mis la capacité ${category} du ${shortDay(date)} à ${next}`, ctx.now),
        message: `${shortDay(date)} : ${next} par jour`,
      }
    },
    async undo(ctx, entry) {
      await ctx.payload.update({ collection: 'capacity-pools', id: entry.entityId, data: { overrides: entry.before.overrides }, ...SYS, context: { studioAudited: true } })
      return { message: 'Annulé.' }
    },
  },
}

const DAY_FR = { Monday: 'lundi', Tuesday: 'mardi', Wednesday: 'mercredi', Thursday: 'jeudi', Friday: 'vendredi', Saturday: 'samedi', Sunday: 'dimanche' }
export const dayFr = (d) => DAY_FR[d] || d
