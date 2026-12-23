import Link from 'next/link'
import { studioPage } from '@/lib/studio/guard'
import { localParts, addDays, shortDay, clockFr, dayOf, WEEKDAYS, nextOpening } from '@/lib/studio/time'
import { statusLine, shopBanners } from '@/lib/studio/shop'
import { whenFr, plural, customerName, windowLabel } from '@/lib/studio/format'
import { closurePlan, affectedOrders, ordersToMove, withPhone, REASONS, DURATIONS } from '@/lib/studio/closure'
import { ordersBetween } from '@/lib/studio/orders'
import { holidaySuggestions, holidayOn } from '@/lib/ordering/holidays'
import { capacityOn } from '@/lib/ordering'
import { onlineState } from '@/lib/ordering/availability'
import { phoneDisplay } from '@/lib/ordering/customer'
import { liveChannels } from '@/lib/messaging/senders'
import { PRODUCTION_CATEGORIES } from '@/collections/Catalog'
import { toGive } from '@/lib/facts'
import { ActionForm } from '@/components/studio/ActionForm'
import { SaveBar } from '@/components/studio/SaveBar'
import { Flash } from '@/components/studio/Flash'

export const metadata = { title: 'Boutique & heures · Coco Studio' }

const BACK = '/boutique/'
const DAY_FR = { Monday: 'lundi', Tuesday: 'mardi', Wednesday: 'mercredi', Thursday: 'jeudi', Friday: 'vendredi', Saturday: 'samedi', Sunday: 'dimanche' }
const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].filter((d) => WEEKDAYS.includes(d))
const CAT = Object.fromEntries(PRODUCTION_CATEGORIES.map((c) => [c.value, c.label]))
const STATE_FR = { to_confirm: 'à confirmer', closed: 'fermé', open: 'ouvert (heures habituelles)', special: 'heures spéciales' }

// `byText`: a text service is connected; without one, the team calls.
function Effects({ plan, orders, mode, now, byText }) {
  const told = byText ? withPhone(orders).length : orders.length
  return (
    <ul>
      {mode === 'special' ? <li>afficher « fermé » le {shortDay(plan.firstDay)} sur le site, en français, en anglais et en espagnol</li> : <li>afficher un bandeau sur le site, en français, en anglais et en espagnol</li>}
      {mode === 'special' ? <li>retirer les cueillettes en ligne de ce jour</li> : <li>mettre en pause les commandes en ligne</li>}
      <li>mettre des heures spéciales sur Google : à faire à la main (1 min)</li>
      <li>{told ? `${byText ? 'texter' : 'appeler'} ${plural(told, 'client', 'clients')} : choisir une autre date ou annuler` : `aucun client à ${byText ? 'texter' : 'appeler'}`}</li>
      {orders.length > told && <li>{orders.length - told} sans téléphone : à appeler ou écrire</li>}
      <li>tout remettre {whenFr(plan.until, now)}</li>
    </ul>
  )
}

// Boutique & heures (16 §3.6): is the shop open, and what the site and Google say about it. What is used every week stays open;
// the settings of the launch fold (they made this page 8,000 px long on a phone).
export default async function Boutique({ searchParams }) {
  const ctx = await studioPage('boutique')
  const now = new Date()
  const today = localParts(now).iso
  const [shop, business] = await Promise.all([ctx.payload.findGlobal({ slug: 'shop', locale: 'fr', depth: 0, ...ctx.as }), ctx.payload.findGlobal({ slug: 'business', locale: 'fr', depth: 0, ...ctx.as })])
  const line = statusLine(shop, now)
  const banners = shopBanners(shop, now)
  const online = onlineState(shop, now)
  const canClose = ctx.can('shop.closure')
  const byText = liveChannels().sms
  // The agency sees no customer.
  const toMove = ctx.can('order.ready') ? ordersToMove(await ordersBetween(ctx, addDays(today, -14), addDays(today, 400), { statuses: ['paid', 'ready'] }), shop, now) : []
  const editHours = ctx.can('shop.hours')

  let preview = null
  if (canClose) {
    const orders = ctx.can('order.ready') ? await ordersBetween(ctx, today, addDays(today, 1), { statuses: ['paid', 'ready'] }) : []
    preview = Object.fromEntries(
      ['jour', 'demain'].map((d) => {
        const plan = closurePlan(shop, d, { now })
        return [d, { plan, orders: affectedOrders(orders, plan, now) }]
      }),
    )
  }

  const special = [...(shop.specialDays || [])].filter((d) => dayOf(d.date) >= today).sort((a, b) => String(a.date).localeCompare(String(b.date)))
  const suggestions = holidaySuggestions(shop, { fromISO: today }).filter((h) => h.date <= addDays(today, 365))
  const pools = (await ctx.payload.find({ collection: 'capacity-pools', limit: 20, depth: 0, ...ctx.as })).docs
  const capDays = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(today, i))
  const caps = {}
  for (const p of pools) caps[p.productionCategory] = await Promise.all(capDays.map((d) => capacityOn(ctx.payload, { date: d, category: p.productionCategory, now })))
  const season = (await ctx.payload.find({ collection: 'seasons', where: { key: { equals: 'noel' } }, limit: 1, depth: 0, ...ctx.as }).catch(() => ({ docs: [] }))).docs[0] || null
  const seasonPickups = (season?.pickupDates || []).map((d) => dayOf(d.date)).filter(Boolean)
  const canOrdering = ctx.can('shop.ordering')
  const a = business.address || {}
  const hoursByDay = Object.fromEntries((shop.hours || []).map((h) => [h.day, h]))
  const firstPickup = seasonPickups[0] ? shortDay(seasonPickups[0]) : null

  return (
    <>
      <div className="st-head">
        <h1>Boutique & heures</h1>
      </div>
      <Flash ctx={ctx} searchParams={searchParams} back={BACK} />

      <div className="card">
        <p>
          <strong>
            <span aria-hidden="true">{line.icon}</span> {line.text}
          </strong>
        </p>
        <p className="meta">
          Commandes en ligne : {online.open ? 'actives' : online.reason === 'disabled' ? 'pas encore ouvertes (formulaire de demande)' : online.reason === 'paused' ? 'en pause' : online.reason === 'closure' ? 'fermées (fermeture)' : online.reason === 'hours' ? `en attente des heures · ${toGive('heures d’ouverture')}` : 'non disponibles'}
        </p>
      </div>
      {banners.map((b) => (
        <div className="st-banner" data-tone={b.tone} key={b.key} role="status">
          <span>{b.text}</span>
          {ctx.can(b.action) && (
            <ActionForm type={b.action} back={BACK} needsNetwork>
              <button className="btn" type="submit">
                {b.label}
              </button>
            </ActionForm>
          )}
        </div>
      ))}

      {canClose && (
        <details className="card" id="fermer">
          <summary className="btn btn-primary">Fermeture exceptionnelle</summary>
          <ActionForm type="shop.closure" back={BACK} needsNetwork className="closure-form">
            <fieldset className="field">
              <legend>Pourquoi?</legend>
              <div className="choices">
                {REASONS.map(([v, l]) => (
                  <label className="choice" key={v}>
                    <input type="radio" name="reason" value={v} required />
                    <span>{l}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="field">
              <legend>Combien de temps?</legend>
              <div className="choices">
                {DURATIONS.map(([v, l]) => (
                  <label className="choice" key={v}>
                    <input type="radio" name="duree" value={v} required />
                    <span>{l}</span>
                  </label>
                ))}
              </div>
              <label htmlFor="fermer-jusqua" className="hint">
                Jusqu’au (inclus), pour « Jusqu’au… »
              </label>
              <input id="fermer-jusqua" name="date" type="date" min={today} max={addDays(today, 60)} />
            </fieldset>
            <div className="effects">
              <strong>Ça va :</strong>
              {preview && (
                <>
                  <div className="fx" data-duree="jour">
                    <p className="meta fx-title">Reste de la journée</p>
                    <Effects plan={preview.jour.plan} orders={preview.jour.orders} mode="closure" now={now} byText={byText} />
                  </div>
                  <div className="fx" data-duree="demain">
                    <p className="meta fx-title">Demain</p>
                    <Effects plan={preview.demain.plan} orders={preview.demain.orders} mode="special" now={now} byText={byText} />
                  </div>
                  <div className="fx" data-duree="jusqua">
                    <p className="meta fx-title">Jusqu’au…</p>
                    <ul>
                      <li>afficher un bandeau sur le site et mettre en pause les commandes en ligne</li>
                      <li>mettre des heures spéciales sur Google : à faire à la main (1 min)</li>
                      <li>{byText ? 'texter' : 'appeler'} les clients de ces jours : choisir une autre date ou annuler</li>
                      <li>tout remettre à la première ouverture après la date choisie</li>
                    </ul>
                  </div>
                </>
              )}
            </div>
            <p className="meta">{byText ? 'Les textos partent 60 secondes après, le temps d’« Annuler ».' : 'Aucun texto ne part encore : Studio vous donne ensuite la liste des clients à appeler.'}</p>
            <button className="btn btn-primary" type="submit">
              Fermer la boutique
            </button>
          </ActionForm>
        </details>
      )}

      {toMove.length > 0 && (
        <section className="card" id="a-appeler" aria-labelledby="a-appeler-titre">
          <h2 id="a-appeler-titre" style={{ marginTop: 0 }}>
            {byText ? plural(toMove.length, 'commande à régler', 'commandes à régler') : plural(toMove.length, 'client à appeler', 'clients à appeler')}
          </h2>
          <p className="meta">La cueillette tombe un jour fermé ou en dehors des heures : proposez un autre moment ou l’annulation. Une commande quitte la liste quand elle est remise ou annulée.</p>
          <ul className="rows">
            {toMove.map((o) => (
              <li key={o.id}>
                <span className="grow">
                  <Link href={`/commandes/${o.id}/`}>
                    Commande {o.number} · {customerName(o.customer)}
                  </Link>
                  <small className="meta" style={{ display: 'block' }}>
                    {shortDay(o.pickupDate)} · {windowLabel(o)}
                  </small>
                </span>
                {o.customer?.phone && (
                  <a className="btn" href={`tel:${o.customer.phone}`}>
                    {phoneDisplay(o.customer.phone)}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="btn-row" style={{ marginBlock: '0.75rem' }}>
        {ctx.can('shop.busy') && (
          <div className="card" style={{ flex: '1 1 16rem' }}>
          <details>
            <summary className="btn" style={{ inlineSize: '100%' }}>
              Délai allongé
            </summary>
            <ActionForm type="shop.busy" back={BACK} needsNetwork>
              <fieldset className="field">
                <legend>Délai de plus</legend>
                <div className="choices">
                  {[
                    ['30', '+30 min'],
                    ['60', '+1 h'],
                    ['demain', 'Pour demain'],
                  ].map(([v, l], i) => (
                    <label className="choice" key={v}>
                      <input type="radio" name="minutes" value={v} defaultChecked={i === 1} />
                      <span>{l}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="field">
                <legend>Jusqu’à</legend>
                <div className="choices">
                  {[
                    ['fermeture', 'la fermeture'],
                    ['14:00', '14 h'],
                  ].map(([v, l], i) => (
                    <label className="choice" key={v}>
                      <input type="radio" name="until" value={v} defaultChecked={i === 0} />
                      <span>{l}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <p className="meta">Les commandes déjà confirmées ne changent pas.</p>
              <button className="btn btn-primary" type="submit">
                Allonger le délai
              </button>
            </ActionForm>
          </details>
          <p className="meta">Trop de travail : les nouvelles commandes en ligne sont prévues plus tard.</p>
          </div>
        )}
        {ctx.can('shop.pause') && (
          <div className="card" style={{ flex: '1 1 16rem' }}>
          <details>
            <summary className="btn" style={{ inlineSize: '100%' }}>
              Pause en ligne
            </summary>
            <ActionForm type="shop.pause" back={BACK} needsNetwork>
              <fieldset className="field">
                <legend>Pause</legend>
                <div className="choices">
                  {[
                    ['1h', '1 h'],
                    ['fermeture', 'Reste de la journée'],
                    ['demain', 'Jusqu’à demain'],
                  ].map(([v, l], i) => (
                    <label className="choice" key={v}>
                      <input type="radio" name="until" value={v} defaultChecked={i === 0} />
                      <span>{l}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <p className="meta">Les commandes déjà confirmées restent prévues.</p>
              <button className="btn btn-primary" type="submit">
                Mettre en pause
              </button>
            </ActionForm>
          </details>
          <p className="meta">Plus de commandes sur le site pendant ce temps. La boutique, elle, reste ouverte.</p>
          </div>
        )}
      </div>

      <section aria-labelledby="heures">
        <h2 id="heures">Heures habituelles</h2>
        {!(shop.hours || []).length && <p className="error-summary">{toGive('heures d’ouverture confirmées par la propriétaire')}</p>}
        {editHours ? (
          <ActionForm type="shop.hours" back={BACK} needsNetwork className="card">
            <ul className="rows">
              {WEEK.map((day) => {
                const h = hoursByDay[day]
                return (
                  <li key={day} style={{ flexWrap: 'wrap' }}>
                    <label className="check grow">
                      <input type="checkbox" name={`open_${day}`} defaultChecked={Boolean(h)} />
                      <span style={{ textTransform: 'capitalize' }}>{DAY_FR[day]}</span>
                    </label>
                    <span className="btn-row">
                      <label className="sr-only" htmlFor={`opens_${day}`}>
                        Ouverture {DAY_FR[day]}
                      </label>
                      <input id={`opens_${day}`} name={`opens_${day}`} type="time" step={900} defaultValue={h?.opens || ''} style={{ inlineSize: '8rem' }} />
                      <span aria-hidden="true">–</span>
                      <label className="sr-only" htmlFor={`closes_${day}`}>
                        Fermeture {DAY_FR[day]}
                      </label>
                      <input id={`closes_${day}`} name={`closes_${day}`} type="time" step={900} defaultValue={h?.closes || ''} style={{ inlineSize: '8rem' }} />
                    </span>
                  </li>
                )
              })}
            </ul>
            <SaveBar effects="Ça va changer : le site. Sur Google et Apple : à faire à la main." />
          </ActionForm>
        ) : (
          <ul className="rows card">
            {WEEK.map((day) => (
              <li key={day}>
                <span style={{ textTransform: 'capitalize' }}>{DAY_FR[day]}</span>
                <span>{hoursByDay[day] ? `${clockFr(hoursByDay[day].opens)} – ${clockFr(hoursByDay[day].closes)}` : 'fermé'}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="jours-speciaux-titre" id="jours-speciaux">
        <h2 id="jours-speciaux-titre">Jours spéciaux</h2>
        {[...special.map((d) => ({ date: dayOf(d.date), label: d.label, state: d.state, opens: d.opens, closes: d.closes, saved: true })), ...suggestions.map((s) => ({ date: s.date, label: s.label, state: 'to_confirm', saved: false }))]
          .sort((x, y) => x.date.localeCompare(y.date))
          .map((d) => (
            <div className="card" key={d.date} data-tone={d.state === 'to_confirm' && d.date <= addDays(today, 30) ? 'warn' : undefined}>
              <div className="card-head">
                <h3>
                  {shortDay(d.date)}
                  {d.label ? ` · ${d.label}` : ''}
                </h3>
                <span className="tag" data-tone={d.state === 'to_confirm' ? 'warn' : d.state === 'closed' ? 'bad' : 'ok'}>
                  {d.state === 'special' ? `${clockFr(d.opens)} – ${clockFr(d.closes)}` : STATE_FR[d.state]}
                </span>
              </div>
              {ctx.can('shop.special') && (
                <div className="btn-row" style={{ marginBlockStart: '0.5rem' }}>
                  {['open', 'closed'].map((st) => (
                    <ActionForm key={st} type="shop.special" fields={{ date: d.date, state: st, label: d.label || '' }} back={`${BACK}#jours-speciaux`} needsNetwork>
                      <button className="btn" type="submit" aria-pressed={d.state === st}>
                        {st === 'open' ? 'Ouvert' : 'Fermé'}
                      </button>
                    </ActionForm>
                  ))}
                  <details>
                    <summary className="btn">Heures spéciales</summary>
                    <ActionForm type="shop.special" fields={{ date: d.date, state: 'special', label: d.label || '' }} back={`${BACK}#jours-speciaux`} needsNetwork className="btn-row">
                      <label className="sr-only" htmlFor={`sp-o-${d.date}`}>
                        Ouverture
                      </label>
                      <input id={`sp-o-${d.date}`} name="opens" type="time" step={900} required defaultValue={d.opens || ''} style={{ inlineSize: '8rem' }} />
                      <label className="sr-only" htmlFor={`sp-c-${d.date}`}>
                        Fermeture
                      </label>
                      <input id={`sp-c-${d.date}`} name="closes" type="time" step={900} required defaultValue={d.closes || ''} style={{ inlineSize: '8rem' }} />
                      <button className="btn" type="submit">
                        Enregistrer
                      </button>
                    </ActionForm>
                  </details>
                  {d.saved && !holidayOn(d.date) && (
                    <ActionForm type="shop.special" fields={{ date: d.date, state: 'remove' }} back={`${BACK}#jours-speciaux`} needsNetwork>
                      <button className="btn" type="submit">
                        Retirer
                      </button>
                    </ActionForm>
                  )}
                </div>
              )}
            </div>
          ))}
        {ctx.can('shop.special') && (
          <details className="card" id="ajouter-un-jour">
            <summary className="btn">Ajouter un jour ou des vacances</summary>
            <ActionForm type="shop.special" back={`${BACK}#jours-speciaux`} needsNetwork resetOnDone className="day-form">
              <fieldset className="field">
                <legend>La boutique sera</legend>
                <div className="choices">
                  <label className="choice">
                    <input type="radio" name="state" value="closed" defaultChecked />
                    <span>Fermée</span>
                  </label>
                  <label className="choice">
                    <input type="radio" name="state" value="special" />
                    <span>Ouverte à d’autres heures</span>
                  </label>
                </div>
              </fieldset>
              <div className="field">
                <label htmlFor="jour-date">Date</label>
                <input id="jour-date" name="date" type="date" required min={today} style={{ inlineSize: '12rem' }} />
              </div>
              <div className="field day-to">
                <label htmlFor="jour-au">Jusqu’au (facultatif)</label>
                <input id="jour-au" name="to" type="date" min={today} style={{ inlineSize: '12rem' }} />
                <span className="hint">Pour plusieurs jours de suite.</span>
              </div>
              <div className="day-hours">
                <div className="field">
                  <label htmlFor="jour-ouvre">Ouverture</label>
                  <input id="jour-ouvre" name="opens" type="time" step={900} style={{ inlineSize: '8rem' }} />
                </div>
                <div className="field">
                  <label htmlFor="jour-ferme">Fermeture</label>
                  <input id="jour-ferme" name="closes" type="time" step={900} style={{ inlineSize: '8rem' }} />
                </div>
              </div>
              <div className="field">
                <label htmlFor="jour-nom">Nom (facultatif)</label>
                <input id="jour-nom" name="label" type="text" maxLength={60} />
                <span className="hint">Il paraît sur le site : « Vacances », « Fête des Mères »…</span>
              </div>
              <button className="btn btn-primary" type="submit">
                Enregistrer
              </button>
            </ActionForm>
          </details>
        )}
        <p className="meta">Tant que personne n’a choisi, le site écrit « appelez avant de venir » pour un jour férié et n’y prend aucune commande en ligne.</p>
      </section>

      <section aria-labelledby="reservation">
        {canOrdering ? (
          <details className="fold">
            <summary>
              <h2 id="reservation">Commande en ligne</h2>
              <small>
                {shop.ordering?.enabled ? 'Ouverte' : 'Fermée'} · heure limite {shop.ordering?.nextDayCutoff ? clockFr(shop.ordering.nextDayCutoff) : '—'}
              </small>
            </summary>
          <ActionForm type="shop.ordering" back={`${BACK}#reservation`} needsNetwork className="card">
            <label className="check">
              <input type="checkbox" name="enabled" value="true" defaultChecked={Boolean(shop.ordering?.enabled)} />
              <span>Les clients peuvent commander sur le site</span>
            </label>
            <p className="meta">Décoché : le site n’affiche plus « Ajouter à ma boîte » et invite à appeler ou à envoyer une demande. Pour une courte pause, utilisez plutôt « Pause en ligne ».</p>
            <div className="field">
              <label htmlFor="heure-limite">Heure limite pour le lendemain</label>
              <input id="heure-limite" name="cutoff" type="time" step={900} required defaultValue={shop.ordering?.nextDayCutoff || '14:00'} style={{ inlineSize: '8rem' }} />
              <span className="hint">Passé cette heure, un produit à 24 h se réserve pour le surlendemain.</span>
            </div>
            <div className="field">
              <label htmlFor="duree-plage">Durée d’une plage de cueillette</label>
              <select id="duree-plage" name="windowMinutes" defaultValue={String(shop.ordering?.windowMinutes || 30)}>
                <option value="15">15 minutes</option>
                <option value="30">30 minutes</option>
                <option value="60">1 heure</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="par-plage">Commandes au plus par plage</label>
              <input id="par-plage" name="maxPerWindow" type="number" min={1} max={50} required defaultValue={shop.ordering?.maxPerWindow || 4} style={{ inlineSize: '8rem' }} />
            </div>
            <div className="field">
              <label htmlFor="jours-avance">Jours d’avance au plus</label>
              <input id="jours-avance" name="maxDaysAhead" type="number" min={1} max={365} required defaultValue={shop.ordering?.maxDaysAhead || 60} style={{ inlineSize: '8rem' }} />
            </div>
            <fieldset className="field">
              <legend>Ce que la boutique peut préparer par jour</legend>
              {pools.map((p) => (
                <div className="field" key={p.id}>
                  <label htmlFor={`cap-${p.productionCategory}`}>{CAT[p.productionCategory] || p.productionCategory}</label>
                  <input id={`cap-${p.productionCategory}`} name={`cap_${p.productionCategory}`} type="number" min={0} max={10000} defaultValue={typeof p.defaultPerDay === 'number' ? p.defaultPerDay : ''} style={{ inlineSize: '8rem' }} />
                </div>
              ))}
              {!pools.length && <p className="meta">Pas encore de familles : à créer dans « Réglages techniques ».</p>}
            </fieldset>
            <button className="btn btn-primary" type="submit">
              Enregistrer la commande en ligne
            </button>
          </ActionForm>
          </details>
        ) : (
          <>
            <h2 id="reservation">Commande en ligne</h2>
            <p className="card">{shop.ordering?.enabled ? 'Ouverte' : 'Fermée'} · heure limite {shop.ordering?.nextDayCutoff ? clockFr(shop.ordering.nextDayCutoff) : '—'}</p>
          </>
        )}
      </section>
      {canOrdering && season && (
        <section aria-labelledby="buches">
          <details className="fold">
            <summary>
              <h2 id="buches">Bûches de Noël</h2>
              <small>{firstPickup ? `Première cueillette : ${firstPickup}` : 'Dates à choisir'}</small>
            </summary>
          <ActionForm type="shop.season" fields={{ key: 'noel' }} back={`${BACK}#buches`} needsNetwork className="card">
            <div className="field">
              <label htmlFor="saison-ouvre">Les précommandes ouvrent le</label>
              <input id="saison-ouvre" name="opens" type="date" required defaultValue={season.preorderOpensAt ? localParts(season.preorderOpensAt).iso : ''} />
            </div>
            <div className="field">
              <label htmlFor="saison-ferme">Elles ferment le (inclus)</label>
              <input id="saison-ferme" name="closes" type="date" required defaultValue={season.preorderClosesAt ? localParts(season.preorderClosesAt).iso : ''} />
            </div>
            <fieldset className="field">
              <legend>Dates de cueillette</legend>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i}>
                  <label className="sr-only" htmlFor={`saison-date-${i}`}>
                    Date de cueillette {i + 1}
                  </label>
                  <input id={`saison-date-${i}`} name="pickup[]" type="date" defaultValue={seasonPickups[i] || ''} />
                </div>
              ))}
            </fieldset>
            <button className="btn" type="submit">
              Enregistrer les dates des bûches
            </button>
          </ActionForm>
          </details>
        </section>
      )}

      <section aria-labelledby="capacite">
        <details className="fold">
          <summary>
            <h2 id="capacite">Combien de gâteaux par jour</h2>
            <small>Jour par jour, pour les 7 prochains jours</small>
          </summary>
        {!pools.length && <p className="card">{toGive('capacité de production par jour')}</p>}
        {pools.map((p) => (
          <div className="card" key={p.id}>
            <div className="card-head">
              <h3>{CAT[p.productionCategory] || p.productionCategory} par jour</h3>
              <strong>{typeof p.defaultPerDay === 'number' ? p.defaultPerDay : toGive('capacité')}</strong>
            </div>
            <ul className="rows">
              {caps[p.productionCategory].map((c) => (
                <li key={c.date}>
                  <span className="grow">
                    {c.date === today ? 'Aujourd’hui' : shortDay(c.date)} : {c.limit === null ? '—' : `${c.used}/${c.limit}`}
                  </span>
                  {ctx.can('capacity.adjust') && c.limit !== null && (
                    <span className="btn-row">
                      {[-1, 1].map((delta) => (
                        <ActionForm key={delta} type="capacity.adjust" fields={{ category: p.productionCategory, date: c.date, delta }} back={`${BACK}#capacite`} needsNetwork>
                          <button className="btn" type="submit" aria-label={`${delta > 0 ? 'Un de plus' : 'Un de moins'} le ${shortDay(c.date)}`}>
                            {delta > 0 ? '+' : '−'}
                          </button>
                        </ActionForm>
                      ))}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
        </details>
      </section>

      <section aria-labelledby="fiche">
        <h2 id="fiche">Nom, adresse et téléphone (verrouillés)</h2>
        <div className="card">
          <p>
            <strong>{business.name}</strong>
          </p>
          <p>
            {[a.street, a.city].filter(Boolean).join(', ') || toGive('adresse')} · {business.phoneDisplay || toGive('téléphone')}
          </p>
          <p className="meta">Sur le site : à jour tout seul. Sur Google et Apple : à vérifier à la main.</p>
          <p className="meta">Nom verrouillé : le même partout, sans mots-clés. Un changement passe par l’agence et la propriétaire.</p>
        </div>
      </section>
      <p className="meta">Prochaine ouverture : {nextOpening(shop, now) ? whenFr(nextOpening(shop, now), now) : toGive('heures d’ouverture')}</p>
    </>
  )
}
