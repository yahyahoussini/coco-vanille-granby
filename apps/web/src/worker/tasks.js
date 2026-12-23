// Worker jobs (APP_ROLE=worker, `npm run worker`): every tick sends the messages whose undo window is over,
// expires payment holds and quotes, marks orders not picked up after closing; every minute, the Journal's posts due today
// go public and the cached pages whose dated words have just changed are refreshed; once a night, the retention job
// deletes allergy notes 30 days after pickup (07 O9) and « Écrivez-nous » conversations 90 days after their last
// message (research/sessions/04 #10), and the display case of the day before is emptied. Each job is idempotent, so a
// restart is harmless.
import { localParts, addDays, dayBounds, dayOf, closingOf, nextOpening, toMinutes, zonedTime } from '../lib/studio/time.js'
import { canTransition } from '../lib/ordering/state.js'
import { cancelIntent } from '../lib/payments/stripe.js'
import { notifyNotPickedUp } from '../lib/messaging/notify.js'
import { kindOf } from '../lib/messaging/queue.js'
import { withCapacityLock } from '../lib/ordering/context.js'
import { holdIsLive } from '../lib/ordering/capacity.js'
import { HOLD_EXPIRED } from '../lib/payments/settle.js'
import { closedForPickup } from '../lib/studio/closure.js'
import { purgeConversations } from '../lib/chat/server.js'
import { affected, revalidatePublic } from '../lib/revalidate.js'

const SYS = { overrideAccess: true, depth: 0 }
export const MAX_ATTEMPTS = 5
// What a message says when no sending service is connected (senders.js « log »).
export const NOT_SENT = 'aucun service d’envoi : rien n’est parti'
// Payload's key-value table: the last moment after which the public pages were refreshed (refreshDatedPages).
const LAST_REFRESH = 'public-pages-refreshed'
export const RETENTION_DAYS = 30
// Messages about an order that only make sense while it is still in that state: « vous attend au comptoir »
// once it is handed over, « pas été récupérée » once the customer came, a reminder once it is gone.
const ORDER_FOLLOWUPS = { order_reminder: ['paid', 'ready'], order_ready: ['ready'], order_not_picked_up: ['not_picked_up'] }

const entry = (status, note, now) => ({ at: new Date(now).toISOString(), status, by: 'worker', source: 'worker', note })
const push = (doc, e) => [...(Array.isArray(doc.timeline) ? doc.timeline : []), e]

export async function sendDueMessages(payload, { now = new Date(), senders, limit = 20 } = {}) {
  const due = await payload.find({
    collection: 'messages',
    where: { and: [{ status: { equals: 'queued' } }, { or: [{ sendAfter: { less_than_equal: new Date(now).toISOString() } }, { sendAfter: { exists: false } }] }] },
    sort: 'sendAfter',
    limit,
    ...SYS,
  })
  const out = { sent: 0, failed: 0, cancelled: 0, retried: 0 }
  for (const m of due.docs) {
    // Claim it: a second worker (or a restart) skips what is already being sent.
    const claimed = await payload.update({ collection: 'messages', where: { and: [{ id: { equals: m.id } }, { status: { equals: 'queued' } }] }, data: { status: 'sending' }, ...SYS })
    if (!claimed.docs?.length) continue
    const attempts = (m.attempts || 0) + 1
    try {
      if (m.order && ORDER_FOLLOWUPS[m.template]) {
        const order = await payload.findByID({ collection: 'orders', id: m.order, ...SYS, disableErrors: true }).catch(() => null)
        if (!order || !ORDER_FOLLOWUPS[m.template].includes(order.status)) {
          await payload.update({ collection: 'messages', id: m.id, data: { status: 'cancelled', error: 'commande annulée ou déjà traitée' }, ...SYS })
          out.cancelled += 1
          continue
        }
      }
      // The template decides, whatever the row says (a row queued before the collection was locked down).
      if (m.kind === 'commercial' || kindOf(m.template) === 'commercial') {
        // Commercial messages need a matching consent (07 A5); none is sent by this module yet.
        await payload.update({ collection: 'messages', id: m.id, data: { status: 'cancelled', error: 'message commercial sans consentement vérifié' }, ...SYS })
        out.cancelled += 1
        continue
      }
      const sender = senders[m.channel]
      if (!sender) throw new Error(`no sender for ${m.channel}`)
      const res = await sender.send({ to: m.to, body: m.body, subject: m.subject, text: m.body, html: m.html, attachments: m.attachments || [], template: m.template })
      // The log sender only wrote it in the container's log: the record says so, the order claims no copy of the contract,
      // and a service connected later never picks up these old messages.
      if (sender.name === 'log') {
        await payload.update({ collection: 'messages', id: m.id, data: { status: 'cancelled', providerId: res?.providerId || null, attempts, error: NOT_SENT }, ...SYS })
        out.cancelled += 1
        continue
      }
      await payload.update({ collection: 'messages', id: m.id, data: { status: 'sent', providerId: res?.providerId || null, sentAt: new Date(now).toISOString(), attempts, error: null }, ...SYS })
      if (m.template === 'order_confirmed' && m.order) await payload.update({ collection: 'orders', id: m.order, data: { contractSentAt: new Date(now).toISOString() }, ...SYS }).catch(() => null)
      out.sent += 1
    } catch (e) {
      const failed = attempts >= MAX_ATTEMPTS
      const retryAt = new Date(new Date(now).getTime() + attempts * attempts * 60 * 1000).toISOString()
      await payload.update({ collection: 'messages', id: m.id, data: { status: failed ? 'failed' : 'queued', attempts, error: String(e?.message || e).slice(0, 300), sendAfter: failed ? m.sendAfter : retryAt }, ...SYS })
      if (failed) out.failed += 1
      else out.retried += 1
    }
  }
  return out
}

// A web order whose 10-minute hold ran out without payment frees its window and capacity. Each order is read
// again under the booking lock (the payment webhook takes the same lock), so a payment that lands meanwhile is
// never overwritten; the Stripe intent is cancelled after, outside the lock.
export async function expireHolds(payload, { now = new Date() } = {}) {
  const res = await payload.find({ collection: 'orders', where: { and: [{ status: { equals: 'pending_payment' } }, { holdExpiresAt: { less_than: new Date(now).toISOString() } }] }, limit: 100, ...SYS })
  let expired = 0
  for (const o of res.docs) {
    const done = await withCapacityLock(payload, async () => {
      const fresh = await payload.findByID({ collection: 'orders', id: o.id, ...SYS, disableErrors: true }).catch(() => null)
      if (!fresh || fresh.status !== 'pending_payment' || fresh.payment?.status === 'paid' || holdIsLive(fresh, now)) return null
      await payload.update({ collection: 'orders', id: fresh.id, data: { status: 'cancelled', timeline: push(fresh, { ...entry('cancelled', 'Réservation de la plage expirée sans paiement', now), reason: HOLD_EXPIRED }) }, ...SYS })
      return fresh
    })
    if (!done) continue
    expired += 1
    if (done.payment?.provider === 'stripe' && done.payment?.reference) await cancelIntent(payload, done.payment.reference)
  }
  return { holdsExpired: expired }
}

// A quote past its validity frees its tentative hold (« Expirée · place libérée », 16 §3.4); same lock and
// fresh read as the deposit webhook, so a deposit paid meanwhile keeps its request « Acompte reçu ».
export async function expireQuotes(payload, { now = new Date() } = {}) {
  const res = await payload.find({ collection: 'requests', where: { and: [{ status: { equals: 'quoted' } }, { 'quote.validUntil': { less_than: new Date(now).toISOString() } }] }, limit: 100, ...SYS })
  let expired = 0
  for (const r of res.docs) {
    const done = await withCapacityLock(payload, async () => {
      const fresh = await payload.findByID({ collection: 'requests', id: r.id, ...SYS, disableErrors: true }).catch(() => null)
      if (!fresh || fresh.status !== 'quoted' || fresh.payment?.status === 'paid') return null
      if (!fresh.quote?.validUntil || new Date(fresh.quote.validUntil).getTime() >= new Date(now).getTime()) return null
      await payload.update({ collection: 'requests', id: fresh.id, data: { status: 'expired', timeline: push(fresh, entry('expired', 'Soumission expirée · place libérée', now)) }, ...SYS })
      return fresh
    })
    if (!done) continue
    expired += 1
    if (done.payment?.reference) await cancelIntent(payload, done.payment.reference)
  }
  return { quotesExpired: expired }
}

// Paid or ready orders still there after closing time on their pickup day → « Non récupérée » + text (10 §6).
// Not when the shop itself was closed for that pickup (closure or a day set to « Fermé »).
export async function markNotPickedUp(payload, { now = new Date(), shop } = {}) {
  const s = shop || (await payload.findGlobal({ slug: 'shop', ...SYS }))
  const today = localParts(now).iso
  const res = await payload.find({ collection: 'orders', where: { and: [{ status: { in: ['paid', 'ready'] } }, { pickupDate: { less_than: dayBounds(today).to } }] }, limit: 200, ...SYS })
  let marked = 0
  for (const o of res.docs) {
    const day = dayOf(o.pickupDate)
    const closes = closingOf(s, day)
    const over = day < today || (closes && new Date(now).getTime() >= zonedTime(day, closes).getTime())
    if (!over || !canTransition(o.status, 'not_picked_up', 'integration')) continue
    if (closedForPickup(s, o)) continue
    const updated = await payload.update({ collection: 'orders', id: o.id, data: { status: 'not_picked_up', timeline: push(o, entry('not_picked_up', 'Non récupérée à la fermeture', now)) }, ...SYS })
    await notifyNotPickedUp(payload, updated).catch(() => null)
    marked += 1
  }
  return { notPickedUp: marked }
}

// Nightly: allergy notes are deleted 30 days after pickup (07 O9, est. retention).
export async function retention(payload, { now = new Date() } = {}) {
  const cutoff = dayBounds(addDays(localParts(now).iso, -(RETENTION_DAYS - 1))).from
  const res = await payload.find({ collection: 'orders', where: { and: [{ allergyNote: { exists: true } }, { pickupDate: { less_than: cutoff } }] }, limit: 500, ...SYS })
  let cleared = 0
  for (const o of res.docs) {
    if (!o.allergyNote) continue
    await payload.update({ collection: 'orders', id: o.id, data: { allergyNote: null, timeline: push(o, entry(o.status, `Note d’allergie effacée (${RETENTION_DAYS} jours après la cueillette)`, now)) }, ...SYS })
    cleared += 1
  }
  return { allergyNotesDeleted: cleared }
}

// « La vitrine aujourd'hui » is one day's list: at night the one of an earlier day comes off the site (« Reprendre hier »
// in Studio brings it back in one tap, from the audit log). The night's jobs run again when the worker restarts in the
// day, so the day of the list decides: its last change in the audit log, or the product's own last save when there is none.
export async function clearVitrine(payload, { now = new Date() } = {}) {
  const today = localParts(now).iso
  const shown = await payload.find({ collection: 'products', where: { vitrine: { equals: true } }, limit: 200, locale: 'fr', ...SYS })
  if (!shown.docs.length) return { vitrineCleared: 0 }
  const last = (await payload.find({ collection: 'audit-log', where: { entity: { equals: 'vitrine' } }, sort: '-createdAt', limit: 1, ...SYS })).docs[0]
  const old = shown.docs.filter((p) => (last ? String(last.entityId) : localParts(p.updatedAt).iso) < today)
  if (!old.length) return { vitrineCleared: 0 }
  // No hook runs on a direct write: the public pages are due for a refresh (refreshDatedPages, right after, until it works).
  await payload.kv.delete(LAST_REFRESH)
  await takeOffDisplay(payload, old.map((p) => p.id))
  return { vitrineCleared: old.length }
}

// Writes these two fields and nothing else, straight in the database. payload.update would start from the product's newest
// version and publish it, a draft that nobody has finished included; it would also date the product of tonight (updatedAt:
// null leaves the date alone). The newest version is cleared too, first: the next save in Studio starts from it and would
// put the product back on display. If it is a draft, its words, prices, photos and state stay as they are.
async function takeOffDisplay(payload, ids) {
  const off = { vitrine: false, vitrinePlanned: null }
  const newest = await payload.db.findVersions({ collection: 'products', where: { and: [{ parent: { in: ids } }, { latest: { equals: true } }] }, select: { parent: true }, limit: 0 })
  for (const v of newest.docs) await payload.db.updateVersion({ collection: 'products', id: v.id, versionData: { version: { ...off }, updatedAt: null }, returning: false })
  for (const id of ids) await payload.db.updateOne({ collection: 'products', id, data: { ...off, updatedAt: null }, returning: false })
}

// A dated Journal post goes public on its day at 6 h without anyone pressing a button: stamp the first release
// (the address is then fixed, lib/studio/actions/journal.js) and let the posts hook refresh the public pages, the
// sitemap and llms.txt (lib/revalidate.js affected('posts')). Idempotent: a stamped post is never stamped again.
export async function releaseDuePosts(payload, { now = new Date() } = {}) {
  const iso = new Date(now).toISOString()
  const due = await payload.find({ collection: 'posts', where: { and: [{ state: { equals: 'published' } }, { publishedAt: { less_than_equal: iso } }, { releasedAt: { exists: false } }] }, limit: 20, ...SYS })
  for (const p of due.docs) await payload.update({ collection: 'posts', id: p.id, data: { releasedAt: iso }, ...SYS, context: { studioAudited: true } })
  const dueEn = await payload.find({
    collection: 'posts',
    where: { and: [{ state: { equals: 'published' } }, { stateEn: { equals: 'published' } }, { publishedAt: { less_than_equal: iso } }, { releasedEnAt: { exists: false } }] },
    limit: 20,
    ...SYS,
  })
  for (const p of dueEn.docs) await payload.update({ collection: 'posts', id: p.id, data: { releasedEnAt: iso }, ...SYS, context: { studioAudited: true } })
  return { postsReleased: due.docs.length + dueEn.docs.length }
}

// Some words in the cached pages go out of date on their own: « Disponible dès demain » at midnight and at the shop's hour
// limit for the next day, « Épuisé » at the opening, a pause or a closure when it ends (a season's pre-orders open and close
// at midnight). Left alone, a page is renewed only behind the next visitor, who still reads the old one (or behind Google).
// So the whole site is refreshed once after each of these moments. The last one done is kept in the database: a restart
// neither repeats nor misses it, whatever the second a tick falls on, and a refresh that fails is tried again the next minute.
let warnedFor = null
// A new version's pages are rendered before it goes online (infra/scripts/deploy.sh): a moment that falls in between reached
// the version that was leaving. The worker starts right after the switch, so it does the last moment again if it is this recent.
const WARM_UP_MS = 30 * 60e3

export async function refreshDatedPages(payload, { now = new Date(), refresh = revalidatePublic, starting = false } = {}) {
  const shop = await payload.findGlobal({ slug: 'shop', ...SYS })
  const today = localParts(now).iso
  const midnight = zonedTime(today)
  const cutoff = shop.ordering?.nextDayCutoff
  const moments = [midnight, nextOpening(shop, midnight), toMinutes(cutoff) === null ? null : zonedTime(today, cutoff), shop.onlinePause?.until, shop.closure?.until]
  const past = moments.filter(Boolean).map((m) => new Date(m).getTime()).filter((t) => t <= new Date(now).getTime())
  const moment = new Date(Math.max(...past)).toISOString()
  if (starting && new Date(now) - new Date(moment) < WARM_UP_MS) await payload.kv.delete(LAST_REFRESH)
  if ((await payload.kv.get(LAST_REFRESH))?.moment === moment) return { pagesRefreshed: 0 }
  // The same job as a change in the catalogue: every page, the sitemap and llms.txt.
  const r = await refresh(affected('products'))
  if (r.ok) await payload.kv.set(LAST_REFRESH, { moment })
  else if (!r.skipped && warnedFor !== moment) {
    warnedFor = moment
    payload.logger?.warn?.(`public pages not refreshed (${r.error || `HTTP ${r.status}`}): tried again every minute`)
  }
  return { pagesRefreshed: r.ok ? 1 : 0 }
}

// `minutely`: the worker passes it once a minute (Journal releases, dated pages); `nightly`: once a night; `starting`: once,
// on its first tick.
export async function tick(payload, { now = new Date(), senders, nightly = false, minutely = false, starting = false, refresh } = {}) {
  const summary = {}
  Object.assign(summary, await expireHolds(payload, { now }))
  Object.assign(summary, await expireQuotes(payload, { now }))
  Object.assign(summary, await markNotPickedUp(payload, { now }))
  Object.assign(summary, await sendDueMessages(payload, { now, senders }))
  // A failed release (a database not yet migrated) never stops the shop's jobs: logged, tried again next minute.
  if (minutely) Object.assign(summary, await releaseDuePosts(payload, { now }).catch((e) => (payload.logger?.error?.({ err: e }, 'journal release failed'), { postsReleased: 0 })))
  if (nightly) {
    Object.assign(summary, await retention(payload, { now }))
    Object.assign(summary, await purgeConversations(payload, { now }))
    Object.assign(summary, await clearVitrine(payload, { now }))
  }
  // Last, so that an emptied display case leaves the site at once.
  if (minutely || nightly) Object.assign(summary, await refreshDatedPages(payload, { now, refresh, starting }).catch((e) => (payload.logger?.error?.({ err: e }, 'public pages refresh failed'), { pagesRefreshed: 0 })))
  return summary
}
