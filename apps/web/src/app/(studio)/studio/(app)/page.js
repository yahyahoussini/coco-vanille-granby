import { studioPage } from '@/lib/studio/guard'
import { longDay, localParts } from '@/lib/studio/time'
import { ordersOn, sortPickups, pickupSummary } from '@/lib/studio/orders'
import { todoCards, startList, START_HIDDEN_COOKIE } from '@/lib/studio/todo'
import { statusLine, shopBanners } from '@/lib/studio/shop'
import { vitrinePhotoOf } from '@/lib/studio/vitrine'
import { readCookie } from '@/lib/studio/stepup'
import { OrderCard } from '@/components/studio/OrderCard'
import { ActionForm } from '@/components/studio/ActionForm'
import { Flash } from '@/components/studio/Flash'
import { LiveRefresh } from '@/components/studio/LiveRefresh'
import { StartList } from '@/components/studio/StartList'
import { glanceData } from '@/lib/studio/glance'
import { paymentOptions } from '@/lib/payments/settings'
import { quotesByLink } from '@/lib/payments/provider'
import { liveChannels } from '@/lib/messaging/senders'
import { Icon } from '@/components/site/Icon'
import { BigNumbers, PrepList, RequestsWaiting, NextDays, Wants } from '@/components/studio/Glance'

export const metadata = { title: 'Aujourd’hui · Coco Studio' }

// Aujourd'hui (16 §3.1): status line → Boutique & heures, then « d'un coup d'œil » (Dec 2026, lib/studio/glance.js):
// three big numbers, what to prepare by product, the custom cakes waiting for a price with the customer's drawing;
// then search, 3 quick actions, 3 « À faire » cards (the others under « Voir les autres »), « Pour bien démarrer » for the owner until it is done, today's
// pickups by time with one forward button each, the next 7 days and what people ask for most.
export default async function Aujourdhui({ searchParams }) {
  const ctx = await studioPage('aujourdhui')
  const now = new Date()
  const today = localParts(now).iso
  const shop = await ctx.payload.findGlobal({ slug: 'shop', locale: 'fr', depth: 0, ...ctx.as })
  const orders = sortPickups(await ordersOn(ctx, today), now)
  const photo = await vitrinePhotoOf(ctx.payload, today).catch(() => null)
  const hiddenHere = readCookie(ctx.headers, START_HIDDEN_COOKIE) === 'masque'
  const start = ctx.user.role === 'proprietaire' && !hiddenHere ? await startList(ctx, { now, shop }) : null
  const showStart = Boolean(start?.some((l) => !l.done))
  const todo = await todoCards(ctx, { now, shop, todayOrders: orders, photoToday: photo, launch: !showStart })
  const summary = pickupSummary(orders, now)
  const line = statusLine(shop, now)
  const banners = shopBanners(shop, now)
  const open = orders.filter((o) => o.status !== 'picked_up')
  const done = orders.filter((o) => o.status === 'picked_up')
  const glance = await glanceData(ctx, { today, todayOrders: orders, now })
  const byLink = quotesByLink(await paymentOptions(ctx.payload), liveChannels())

  const card = (c) => (
    <div className="card" data-tone={c.tone} key={c.key}>
      <div className="card-head">
        <h3>{c.title}</h3>
        <a className="btn" href={c.href}>
          {c.action}
        </a>
      </div>
      {c.why && <p className="meta">{c.why}</p>}
    </div>
  )

  return (
    <>
      <div className="st-head">
        <h1>Aujourd’hui</h1>
        <span className="st-date">{longDay(today)}</span>
      </div>
      <Flash ctx={ctx} searchParams={searchParams} back="/" />
      <LiveRefresh />

      <a className="st-status" href="/boutique/">
        <span>
          <span aria-hidden="true">{line.icon}</span> {line.text}
          <small>{summary.total ? summary.text : 'Aucune cueillette aujourd’hui'}</small>
        </span>
        <span aria-hidden="true">›</span>
      </a>
      {banners.map((b) => (
        <div className="st-banner" data-tone={b.tone} key={b.key} role="status">
          <span>{b.text}</span>
          {ctx.can(b.action) && (
            <ActionForm type={b.action} back="/" needsNetwork>
              <button className="btn" type="submit">
                {b.label}
              </button>
            </ActionForm>
          )}
        </div>
      ))}

      {/* The order of a counter's morning: the three numbers, the quick buttons, what is late or to do, today's pickups,
          then what to bake, the custom cakes waiting for a price, and the week ahead. */}
      <BigNumbers summary={summary} pieces={glance.pieces} waiting={glance.waitingTotal} oldest={glance.oldest} overdue={glance.overdue} seesRequests={glance.seesRequests} tomorrow={glance.next[0]} />

      <nav className="quick" aria-label="Actions rapides">
        <a className="btn" href="/vitrine/#disponible">
          <Icon name="ban" size={22} /> Épuisé
        </a>
        <a className="btn" href="/vitrine/#photo">
          <Icon name="camera" size={22} /> Photo vitrine
        </a>
        <a className="btn" href="/commandes/telephone/">
          <Icon name="phone" size={22} /> Commande au téléphone
        </a>
      </nav>

      <form method="get" action="/commandes/" role="search" className="field" style={{ marginBlockStart: '0.75rem' }}>
        <label htmlFor="recherche" className="sr-only">
          Rechercher une commande
        </label>
        <input id="recherche" name="q" type="search" placeholder="Rechercher une commande, un nom, un téléphone…" autoComplete="off" enterKeyHint="search" />
      </form>

      {todo.first.length > 0 && (
        <section aria-labelledby="a-faire">
          <h2 id="a-faire">
            À faire <span className="badge">{todo.first.length + todo.more.length}</span>
          </h2>
          {todo.first.map(card)}
          {todo.more.length > 0 && (
            <details>
              <summary className="btn btn-text">{todo.more.length > 1 ? `Voir les ${todo.more.length} autres` : 'Voir l’autre'}</summary>
              {todo.more.map(card)}
            </details>
          )}
        </section>
      )}

      {showStart && <StartList lines={start} hideable />}

      <section aria-labelledby="cueillettes">
        <h2 id="cueillettes">Cueillettes</h2>
        {!open.length && !done.length && <p className="empty">Aucune cueillette aujourd’hui. Les nouvelles commandes arrivent ici.</p>}
        {open.map((o) => (
          <OrderCard key={o.id} order={o} now={now} back="/" />
        ))}
        {done.length > 0 && (
          <details className="card">
            <summary className="btn btn-text">Récupérées ({done.length})</summary>
            {done.map((o) => (
              <OrderCard key={o.id} order={o} now={now} back="/" forward={false} />
            ))}
          </details>
        )}
      </section>

      <PrepList rows={glance.prep} />
      {glance.seesRequests && <RequestsWaiting requests={glance.waiting} total={glance.waitingTotal} now={now} byLink={byLink} />}

      <NextDays days={glance.next} />
      <Wants top={glance.top} occasions={glance.occasions} seesRequests={glance.seesRequests} />
    </>
  )
}
