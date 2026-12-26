// « À faire » on Aujourd'hui: 3 cards at first sight, the others one tap away, filtered by role (16 §3.1, §4.5). Shop work
// first: late answers, unpicked orders after closing, customers to call, then the cake request to answer, a message of the
// site, failed textos, reviews, new orders, holidays to confirm, the display-case photo.
import { can, canSee } from './roles.js'
import { answerTimer, stars, customerName, money, plural } from './format.js'
import { shortDay, addDays, localParts, closingOf, toMinutes, dayBounds, relative } from './time.js'
import { leftOrders, ordersBetween, LEFT_STATUSES } from './orders.js'
import { ordersToMove } from './closure.js'
import { holidaySuggestions } from '../ordering/holidays.js'

export const MAX_CARDS = 3

// What a queued or failed message is about, in the shop's words (the templates' names are English keys).
export const MESSAGE_WORDS = { order_confirmed: 'confirmation de commande', order_ready: 'commande prête', order_reminder: 'rappel de cueillette', order_not_picked_up: 'commande non récupérée', other_slot: 'autre créneau', payment_link: 'lien de paiement', quote_sent: 'soumission', request_answer: 'réponse à une demande', request_received: 'demande reçue', closure: 'fermeture' }

// → { first, more }: a card that finds no place at first sight is never lost.
export function pickCards(cards, max = MAX_CARDS) {
  const sorted = [...cards].sort((a, b) => a.rank - b.rank)
  return { first: sorted.slice(0, max), more: sorted.slice(max) }
}

// « Pour bien démarrer » (owner, Aujourd'hui): the launch steps in the order of docs/22, each with what is left of it.
// Set on this device by « Masquer »: the owner can always find the list again in Plus › Aide.
export const START_HIDDEN_COOKIE = 'cv_demarrer'

export async function startList(ctx, { now = new Date(), shop = {} } = {}) {
  const { payload, user } = ctx
  const count = async (collection, where) => (await payload.count({ collection, where, overrideAccess: true }).catch(() => null))?.totalDocs ?? 0
  const today = localParts(now).iso
  const n = (x, one, many) => `${x} ${x > 1 ? many : one}`
  const prices = await count('products', { and: [{ priceEstimated: { equals: true } }, { availability: { not_equals: 'discontinued' } }] })
  const allergens = await count('products', { and: [{ 'allergensVerified.at': { exists: false } }, { _status: { equals: 'published' } }, { availability: { not_equals: 'discontinued' } }] })
  const facts = await count('site-facts', { proposed: { equals: true } })
  // Nothing marks these settings as read: saving the form once is the owner saying they are right.
  const ordering = await count('audit-log', { and: [{ action: { equals: 'shop.ordering' } }, { undoneAt: { exists: false } }] })
  // Christmas and New Year's Day when they are near, while nobody has chosen: not in the shop's list yet, or there « à confirmer ».
  const near = addDays(today, 90)
  const feast = (iso) => (iso.endsWith('-12-25') ? 'Noël' : iso.endsWith('-01-01') ? 'Jour de l’An' : null)
  const open = holidaySuggestions(shop, { fromISO: today }).map((h) => h.date)
  const unsure = (shop.specialDays || []).filter((d) => d.state === 'to_confirm').map((d) => String(d.date).slice(0, 10))
  const feasts = [...open, ...unsure].filter((iso) => feast(iso) && iso >= today && iso <= near).sort().map(feast)
  const push = await count('push-subscriptions', { user: { equals: user.id } })
  const line = (key, title, left, href, action) => ({ key, title, left, href, action, done: !left })
  return [
    line('prices', 'Les prix', prices ? n(prices, 'produit à vérifier', 'produits à vérifier') : '', '/plus/produits/?vue=prix', 'Vérifier'),
    line('allergens', 'Les allergènes', allergens ? n(allergens, 'fiche à cocher', 'fiches à cocher') : '', '/plus/produits/?vue=allergenes', 'Cocher'),
    line('facts', 'Les réponses du site', facts ? n(facts, 'réponse à vérifier', 'réponses à vérifier') : '', '/plus/faits/', 'Vérifier'),
    line('ordering', 'La commande en ligne', ordering ? '' : 'L’heure limite et les quantités sont proposées par l’agence : relisez, puis enregistrez', '/boutique/#reservation', 'Relire'),
    line('feasts', 'Les heures des Fêtes', feasts.length ? `${feasts.join(', ')} : ouvert ou fermé?` : '', '/boutique/#jours-speciaux', 'Choisir'),
    line('push', 'Les alertes sur votre téléphone', push ? '' : 'Sans alerte, une commande ne se voit que Studio ouvert', '/plus/reglages/#alertes-section', 'Activer'),
  ]
}

// `launch: false` while the owner has « Pour bien démarrer » on the same screen: the same steps once, not twice.
export async function todoCards(ctx, { now = new Date(), shop = {}, todayOrders = [], photoToday = null, launch = true } = {}) {
  const { payload, user } = ctx
  const as = { user, overrideAccess: false }
  const here = localParts(now)
  const cards = []

  if (canSee(user, 'demandes')) {
    // One card, the first to answer: five requests must not hide everything else. The big number above counts them all.
    const req = await payload.find({ collection: 'requests', where: { status: { equals: 'new' } }, sort: 'answerBy', limit: 1, depth: 0, ...as })
    for (const r of req.docs) {
      const t = answerTimer(r.answerBy, now)
      const others = (req.totalDocs || 1) - 1
      cards.push({
        key: `req-${r.id}`,
        rank: t.overdue ? 0 : 1,
        tone: t.overdue ? 'bad' : t.urgent ? 'warn' : undefined,
        title: `Demande · ${r.occasion}${r.guests ? ` · ${r.guests} pers.` : ''} · ${shortDay(r.eventDate)}`,
        why: others ? `${t.text} · et ${plural(others, 'autre demande', 'autres demandes')}` : t.text,
        href: `/demandes/#demande-${r.id}`,
        action: 'Ouvrir',
      })
    }
  }

  if (canSee(user, 'avis') && user.role !== 'agence') {
    const rev = await payload.find({ collection: 'reviews', where: { status: { equals: 'unanswered' } }, sort: 'rating', limit: 3, depth: 0, ...as })
    for (const r of rev.docs) {
      const t = answerTimer(new Date(new Date(r.receivedAt).getTime() + 24 * 3600000), now)
      cards.push({ key: `rev-${r.id}`, rank: r.rating <= 3 ? 2 : 3, tone: r.rating <= 3 ? 'warn' : undefined, title: `Avis ${r.rating}★ · réponse proposée`, why: t.text, href: `/avis/#avis-${r.id}`, action: 'Ouvrir', label: stars(r.rating) })
    }
  }

  // « Écrivez-nous »: someone wrote on the site and waits for the shop (one card: that person, or how many).
  if (canSee(user, 'messages')) {
    const inbox = await payload.find({ collection: 'conversations', where: { unreadForShop: { greater_than: 0 } }, sort: '-lastMessageAt', limit: 3, depth: 0, overrideAccess: true }).catch(() => null)
    const latest = inbox?.docs?.[0]
    if (latest) {
      const n = inbox.totalDocs || inbox.docs.length
      const said = String((latest.messages || []).filter((m) => m.from === 'client').at(-1)?.text || '').replace(/\s+/g, ' ')
      const waiting = inbox.docs.some((c) => now.getTime() - new Date(c.lastMessageAt).getTime() > 2 * 3600000)
      cards.push({
        key: 'chat',
        rank: 1,
        tone: waiting ? 'warn' : undefined,
        title: n > 1 ? `${n} messages du site à lire` : `Message du site · ${latest.name || 'internaute'}`,
        why: `${n > 1 ? 'Dernier : ' : ''}« ${said.length > 80 ? `${said.slice(0, 79)}…` : said} » · ${relative(latest.lastMessageAt, now)}`,
        href: n > 1 ? '/messages/' : `/messages/${latest.id}/`,
        action: 'Répondre',
      })
    }
  }

  if (canSee(user, 'aujourdhui')) {
    // Orders still on the shelf (16 §3.1): today's once the shop has closed, then the last two weeks' until someone acts.
    const closes = closingOf(shop, here.iso)
    const evening = closes && here.minutes >= toMinutes(closes) ? todayOrders.filter((o) => LEFT_STATUSES.includes(o.status)) : []
    const left = evening.length + (await leftOrders(ctx, here.iso)).length
    // Comptoir hands over; only the owner and the manager cancel.
    const settle = can(user, 'order.cancel') ? 'remettez ou annulez' : 'remettez'
    if (left) cards.push({ key: 'unpicked', rank: 0, tone: 'bad', title: `${left} ${left > 1 ? 'commandes non récupérées' : 'commande non récupérée'}`, why: `Appelez ${left > 1 ? `les clients, puis ${settle} chaque commande` : `le client, puis ${settle} la commande`}.`, href: `/commandes/?onglet=aujourdhui${evening.length ? '' : '#non-recuperees'}`, action: 'Voir' })
    // A day closed, or hours changed, after these orders were made: nobody tells the customers but the team.
    const toMove = canSee(user, 'boutique') && user.role !== 'agence' ? ordersToMove(await ordersBetween(ctx, here.iso, addDays(here.iso, 400), { statuses: ['paid', 'ready'] }), shop, now) : []
    if (toMove.length) cards.push({ key: 'move', rank: 0, tone: 'bad', title: plural(toMove.length, 'client à appeler', 'clients à appeler'), why: `${toMove.length > 1 ? 'Leur cueillette tombe' : 'La cueillette tombe'} un jour fermé ou en dehors des heures.`, href: '/boutique/#a-appeler', action: 'Voir' })
    const failed = await payload.find({ collection: 'messages', where: { and: [{ status: { equals: 'failed' } }, { updatedAt: { greater_than_equal: dayBounds(addDays(here.iso, -1)).from } }] }, limit: 3, depth: 1, overrideAccess: true })
    for (const m of failed.docs) {
      const order = m.order && typeof m.order === 'object' ? m.order : null
      cards.push({ key: `sms-${m.id}`, rank: 1, tone: 'bad', title: `${m.channel === 'email' ? 'Courriel' : 'Texto'} non livré${order ? ` à ${customerName(order.customer)}` : ''}`, why: order ? `Commande ${order.number}` : MESSAGE_WORDS[m.template] || 'message au client', href: order ? `/commandes/${order.id}/` : '/commandes/', action: 'Appeler' })
    }
    const open = (shop.hours || []).some((h) => h.day === here.weekday)
    if (open && here.hh >= 10 && !photoToday && canSee(user, 'vitrine')) cards.push({ key: 'photo', rank: 4, title: 'Pas encore de photo de la vitrine aujourd’hui', why: 'La photo du jour s’affiche sur le site.', href: '/vitrine/#photo', action: 'Prendre la photo' })
  }

  // Reservations made on the site since yesterday, whatever their pickup day: nothing else tells the team while no text leaves.
  if (canSee(user, 'commandes') && user.role !== 'agence') {
    const since = new Date(now.getTime() - 24 * 3600000).toISOString()
    const fresh = await payload.count({ collection: 'orders', where: { and: [{ source: { equals: 'web' } }, { createdAt: { greater_than_equal: since } }, { status: { in: ['paid', 'ready'] } }] }, overrideAccess: true }).catch(() => null)
    if (fresh?.totalDocs) cards.push({ key: 'fresh', rank: 2, title: `${fresh.totalDocs} ${fresh.totalDocs > 1 ? 'commandes reçues' : 'commande reçue'} sur le site depuis hier`, why: 'À préparer pour leur jour de cueillette.', href: '/commandes/?recues=1', action: 'Voir' })
  }

  if (['proprietaire', 'gerant'].includes(user.role)) {
    // Money received that must go back within 15 days (07 A9): a cancelled order paid anyway, a payment after
    // its slot was taken, a deposit for a quote that changed or ran out.
    const due = await payload.find({ collection: 'orders', where: { and: [{ 'payment.status': { equals: 'paid' } }, { 'payment.refundDueBy': { exists: true } }] }, sort: 'createdAt', limit: 3, depth: 0, ...as })
    for (const o of due.docs) {
      cards.push({ key: `refund-${o.id}`, rank: 0, tone: 'bad', title: `Remboursement à faire · commande ${o.number}`, why: `${money(o.payment.amountCents || o.totals?.totalCents)} d’ici le ${shortDay(String(o.payment.refundDueBy).slice(0, 10))}`, href: `/commandes/${o.id}/`, action: 'Ouvrir' })
    }
    const known = new Set((shop.specialDays || []).filter((d) => d.state && d.state !== 'to_confirm').map((d) => String(d.date).slice(0, 10)))
    const soon = holidaySuggestions(shop, { fromISO: here.iso }).filter((h) => h.date <= addDays(here.iso, 30) && !known.has(h.date))
    for (const h of soon.slice(0, 2)) cards.push({ key: `hol-${h.date}`, rank: 3, title: `Le ${shortDay(h.date)} approche : ouvert ou fermé?`, why: `${h.label || 'Jour férié'} · à confirmer`, href: '/boutique/#jours-speciaux', action: 'Choisir' })
  }
  // The launch list (2026-11-03): what the agency filled in with approximations, for the owner to check. After the shop's work.
  if (launch && ['proprietaire', 'gerant'].includes(user.role)) {
    const count = async (collection, where) => (await payload.count({ collection, where, overrideAccess: true }).catch(() => null))?.totalDocs ?? 0
    if (!(await count('push-subscriptions', { user: { exists: true } }))) cards.push({ key: 'push', rank: 4, title: 'Recevoir les nouvelles commandes sur votre téléphone', why: 'Sans alerte, une commande ou un message du site ne se voit que Studio ouvert.', href: '/plus/reglages/#alertes-section', action: 'Activer' })
    const facts = await count('site-facts', { proposed: { equals: true } })
    if (facts) cards.push({ key: 'facts', rank: 5, title: `${facts} ${facts > 1 ? 'réponses du site' : 'réponse du site'} à vérifier`, why: 'Le site affiche des réponses proposées par l’agence : lisez-les et touchez « C’est bon », ou changez-les.', href: '/plus/faits/', action: 'Vérifier' })
    const prices = await count('products', { and: [{ priceEstimated: { equals: true } }, { availability: { not_equals: 'discontinued' } }] })
    if (prices) cards.push({ key: 'prices', rank: 6, title: `${prices} ${prices > 1 ? 'produits' : 'produit'} : prix à vérifier`, why: 'Le site affiche « prix indicatif », et une commande garde le prix affiché.', href: '/plus/produits/?vue=prix', action: 'Vérifier' })
    const allergens = await count('products', { and: [{ 'allergensVerified.at': { exists: false } }, { _status: { equals: 'published' } }, { availability: { not_equals: 'discontinued' } }] })
    if (allergens) cards.push({ key: 'allergens', rank: 7, title: `${allergens} ${allergens > 1 ? 'fiches' : 'fiche'} d’allergènes à cocher`, why: 'Sans cette vérification, le site invite le client à appeler avant de commander.', href: '/plus/produits/?vue=allergenes', action: 'Cocher' })
  }
  return pickCards(cards)
}
