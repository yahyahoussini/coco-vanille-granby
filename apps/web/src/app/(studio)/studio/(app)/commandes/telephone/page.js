import Link from 'next/link'
import { redirect } from 'next/navigation'
import { studioPage, firstParam } from '@/lib/studio/guard'
import { availableDays, errorText } from '@/lib/ordering'
import { effectiveAvailability } from '@/lib/ordering/lines'
import { taxBlocker } from '@/lib/ordering/tax'
import { money } from '@/lib/studio/format'
import { shortDay, clockFr } from '@/lib/studio/time'
import { toGive } from '@/lib/facts'
import { paymentOptions } from '@/lib/payments/settings'
import { liveChannels } from '@/lib/messaging/senders'
import { ActionForm } from '@/components/studio/ActionForm'
import { Stepper } from '@/components/studio/Stepper'
import { Flash } from '@/components/studio/Flash'
import { RowFilter } from '@/components/studio/RowFilter'
import { NextStepButton } from '@/components/studio/NextStepButton'

export const metadata = { title: 'Commande au téléphone · Coco Studio' }

const BASE = '/commandes/telephone/'
const SOON = 14 // days shown at once; the others are under « Plus tard »

// Commande téléphone (16 §3.2, F5): 1 products → 2 pickup (only windows with room) → 3 customer → 4 payment.
// Same pools and slots as the web (createOrder, source 'phone'); works as plain GET/POST forms.
export default async function Telephone({ searchParams }) {
  const ctx = await studioPage('commandes')
  // A payment link goes out by text: it needs a card to take and a text service.
  const canSendLink = Boolean((await paymentOptions(ctx.payload)).online && liveChannels().sms)
  if (!ctx.can('order.phone')) redirect('/commandes/')
  const q = (await searchParams) || {}
  const shop = await ctx.payload.findGlobal({ slug: 'shop', locale: 'fr', depth: 0, ...ctx.as })
  const res = await ctx.payload.find({ collection: 'products', where: { and: [{ _status: { equals: 'published' } }, { availability: { not_equals: 'discontinued' } }] }, sort: 'title', limit: 200, depth: 0, locale: 'fr', ...ctx.as })
  const products = res.docs

  const items = []
  for (const [k, v] of Object.entries(q)) {
    const m = k.match(/^q\.(\d+)\.(\d+)$/)
    const qty = Number(firstParam(v))
    if (m && Number.isInteger(qty) && qty > 0) items.push({ productId: Number(m[1]), variantIndex: Number(m[2]), qty: Math.min(qty, 50) })
  }
  const keep = items.map((i) => `q.${i.productId}.${i.variantIndex}=${i.qty}`).join('&')
  const day = /^\d{4}-\d{2}-\d{2}$/.test(firstParam(q.jour) || '') ? firstParam(q.jour) : null
  const byId = new Map(products.map((p) => [String(p.id), p]))
  const lines = items.map((i) => {
    const p = byId.get(String(i.productId))
    const v = p?.variants?.[i.variantIndex]
    return { ...i, product: p, variant: v, cents: Number.isInteger(v?.priceCents) ? v.priceCents : null }
  })
  const subtotal = lines.every((l) => l.cents) ? lines.reduce((s, l) => s + l.cents * l.qty, 0) : null
  const days = items.length ? await availableDays(ctx.payload, { items, source: 'phone' }) : null
  const chosen = day && days ? days.days.find((d) => d.date === day) : null
  const dayLink = (d) => (
    <Link key={d.date} className="btn" href={`${BASE}?${keep}&jour=${d.date}#etape-cueillette`} aria-current={d.date === day ? 'page' : undefined}>
      {shortDay(d.date)}
      {d.toConfirm ? ' (à confirmer)' : ''}
    </Link>
  )
  const formatName = (title, variants, v) => `${title}${variants.length > 1 || v.label ? ` · ${v.label}` : ''}`

  // The whole list: 100 rows and more. It goes away once something is chosen, or the next steps sit 12,000 px down with a
  // customer waiting on the line; it is still in the form, so the quantities still count.
  const picker = (
    <>
      <RowFilter list="liste-produits" label="Trouver un produit" placeholder="ex. paris, baguette…" />
      <ul className="rows filtered" id="liste-produits">
        {products.flatMap((p) =>
          (p.variants || []).map((v, vi) => {
            const soldout = effectiveAvailability(p, shop) === 'soldout'
            const id = `q-${p.id}-${vi}`
            const label = formatName(p.title, p.variants, v)
            // No order can hold it: say so before the customer has chosen it.
            const noTax = taxBlocker({ taxClass: p.taxClass, unitGrams: v.unitWeightGrams })
            const current = items.find((i) => i.productId === p.id && i.variantIndex === vi)?.qty || 0
            return (
              <li key={id}>
                <span className="grow">
                  {label}
                  <small className="meta" style={{ display: 'block' }}>
                    {Number.isInteger(v.priceCents) ? money(v.priceCents) : toGive('prix')}
                    {soldout ? ' · Épuisé' : ''}
                    {noTax ? ' · Taxe à régler par la propriétaire (Plus › Produits) avant de le vendre' : ''}
                  </small>
                </span>
                {(!noTax || current > 0) && <Stepper id={id} name={`q.${p.id}.${vi}`} label={label} defaultValue={current} />}
              </li>
            )
          }),
        )}
      </ul>
      {!products.length && <p className="empty">Aucun produit publié.</p>}
      <NextStepButton staying={items.length > 0}>{items.length ? 'Mettre à jour' : 'Choisir la cueillette'}</NextStepButton>
    </>
  )

  return (
    <>
      <p>
        <Link href="/commandes/">‹ Commandes</Link>
      </p>
      <div className="st-head">
        <h1>Commande au téléphone</h1>
      </div>
      <Flash ctx={ctx} searchParams={searchParams} back={`${BASE}?${keep}${day ? `&jour=${day}` : ''}`} />

      <section aria-labelledby="etape-produits">
        <h2 id="etape-produits">1 · Produits</h2>
        <form method="get" action={`${BASE}#etape-cueillette`} className="card">
          {items.length > 0 ? (
            <>
              <ul className="rows" aria-label="Produits choisis">
                {lines.map((l) => (
                  <li key={`${l.productId}-${l.variantIndex}`}>
                    <span className="grow">
                      {l.qty} × {l.product && l.variant ? formatName(l.product.title, l.product.variants, l.variant) : 'Produit retiré'}
                    </span>
                    <span>{l.cents ? money(l.cents * l.qty) : toGive('prix')}</span>
                  </li>
                ))}
              </ul>
              <details>
                <summary className="btn">Changer les produits</summary>
                {picker}
              </details>
            </>
          ) : (
            picker
          )}
        </form>
      </section>

      {items.length > 0 && (
        <section aria-labelledby="etape-cueillette">
          <h2 id="etape-cueillette">2 · Cueillette</h2>
          {days.days.length ? (
            <nav aria-label="Jour de cueillette">
              <div className="choices">{days.days.slice(0, SOON).map(dayLink)}</div>
              {days.days.length > SOON && (
                <details open={days.days.slice(SOON).some((d) => d.date === day)}>
                  <summary className="btn">Plus tard</summary>
                  <div className="choices">{days.days.slice(SOON).map(dayLink)}</div>
                </details>
              )}
            </nav>
          ) : days.errors.length ? (
            <ul className="error-summary">
              {days.errors.map((e, i) => (
                <li key={i}>
                  {lines[e.item]?.product?.title || 'Produit retiré'} : {errorText(e.code, 'fr')}
                </li>
              ))}
            </ul>
          ) : (
            <p className="error-summary">Aucune journée possible : {errorText(days.reason, 'fr') || days.reason}</p>
          )}
          {day && !chosen && <p className="error-summary">Ce jour n’a plus de place. Choisissez-en un autre.</p>}
        </section>
      )}

      {chosen && (
        <ActionForm type="order.phone" fields={{ items: items.map((i) => `${i.productId}.${i.variantIndex}.${i.qty}`), date: chosen.date }} back={`${BASE}?${keep}&jour=${chosen.date}`} pending="Création de la commande…">
          <fieldset className="field card">
            <legend>Heure ({shortDay(chosen.date)}) · seulement les plages avec de la place</legend>
            <div className="choices">
              {chosen.windows.map((w, i) => (
                <label className="choice" key={w.start}>
                  <input type="radio" name="windowStart" value={w.start} defaultChecked={i === 0} required />
                  <span>
                    {clockFr(w.start)} <small>({w.remaining})</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <section aria-labelledby="etape-client" className="card">
            <h2 id="etape-client" style={{ marginTop: 0 }}>
              3 · Client
            </h2>
            <div className="field">
              <label htmlFor="firstName">Prénom</label>
              <input id="firstName" name="firstName" type="text" autoComplete="off" autoCorrect="off" spellCheck={false} required />
            </div>
            <div className="field">
              <label htmlFor="lastName">Nom (facultatif)</label>
              <input id="lastName" name="lastName" type="text" autoComplete="off" autoCorrect="off" spellCheck={false} />
            </div>
            <div className="field">
              <label htmlFor="phone">Téléphone</label>
              <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="off" required />
            </div>
            <div className="field">
              <label htmlFor="email">Courriel ({liveChannels().email ? 'facultatif, pour la confirmation' : 'facultatif'})</label>
              <input id="email" name="email" type="email" autoComplete="off" autoCapitalize="none" spellCheck={false} />
            </div>
            <fieldset className="field">
              <legend>Langue du client</legend>
              <div className="choices">
                {[
                  ['fr', 'Français'],
                  ['en', 'English'],
                  ['es', 'Español'],
                ].map(([v, l]) => (
                  <label className="choice" key={v}>
                    <input type="radio" name="language" value={v} defaultChecked={v === 'fr'} />
                    <span>{l}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {lines
              .filter((l) => l.product?.cakeMessageMax > 0)
              .map((l) => (
                <div className="field" key={`m-${l.productId}-${l.variantIndex}`}>
                  <label htmlFor={`message_${l.productId}_${l.variantIndex}`}>Message sur le gâteau · {l.product.title} (facultatif)</label>
                  <input id={`message_${l.productId}_${l.variantIndex}`} name={`message_${l.productId}_${l.variantIndex}`} type="text" maxLength={l.product.cakeMessageMax} />
                </div>
              ))}
            <div className="field">
              <label htmlFor="allergyNote">Allergie signalée (facultatif)</label>
              <textarea id="allergyNote" name="allergyNote" maxLength={500} />
              <span className="hint">Visible sur la commande seulement, jamais dans les textos. Supprimée 30 jours après la cueillette.</span>
            </div>
          </section>

          <fieldset className="field card">
            <legend>4 · Paiement</legend>
            <div className="choices">
              <label className="choice">
                <input type="radio" name="payment" value="comptoir" defaultChecked />
                <span>Au comptoir</span>
              </label>
              {canSendLink && (
                <label className="choice">
                  <input type="radio" name="payment" value="lien" />
                  <span>Lien par texto</span>
                </label>
              )}
            </div>
          </fieldset>

          <p>
            <strong>Total {subtotal !== null ? `${money(subtotal)} + taxes` : toGive('prix')}</strong>
          </p>
          <button className="btn btn-primary" type="submit">
            Créer la commande
          </button>
        </ActionForm>
      )}
    </>
  )
}
