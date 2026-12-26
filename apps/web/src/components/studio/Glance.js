// « D'un coup d'œil » on Aujourd'hui (lib/studio/glance.js): the big numbers, what to prepare, the custom cakes
// waiting for a price with the customer's own drawing, the next days and what people ask for most. Server
// components, no script; styles in studio.css (« Coup d'œil »). Customer names never sit in an article.card here,
// so the order cards below stay the only cards that carry them.
import { Sketch } from '../ordering/AtelierSketch'
import { atelierCopy } from '../ordering/atelier-copy'
import { sketchOf, detailsRest, ageText } from '@/lib/studio/glance'
import { shortDay, dayOf } from '@/lib/studio/time'
import { customerName } from '@/lib/studio/format'

const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`

export function BigNumbers({ summary, pieces, waiting, oldest, overdue, seesRequests, tomorrow }) {
  const left = pieces.total - pieces.done
  return (
    <ul className="gl-numbers" aria-label="D’un coup d’œil">
      <li>
        <a className="gl-number" href="#cueillettes" data-tone={summary.late ? 'bad' : undefined}>
          <span className="gl-figure">{summary.total}</span>
          <span className="gl-label">{summary.total > 1 ? 'cueillettes aujourd’hui' : 'cueillette aujourd’hui'}</span>
          <span className="gl-sub">{summary.late ? `${summary.late} en retard` : summary.ready ? `${summary.ready} prêtes` : summary.done ? `${summary.done} récupérées` : ' '}</span>
        </a>
      </li>
      <li>
        <a className="gl-number" href="#a-preparer" data-tone={left > 0 && summary.late ? 'warn' : left <= 0 && pieces.total ? 'ok' : undefined}>
          <span className="gl-figure">
            {pieces.done}
            <small>/{pieces.total}</small>
          </span>
          <span className="gl-label">pièces prêtes</span>
          <span className="gl-sub">{left > 0 ? `${left} encore à faire` : pieces.total ? 'tout est prêt' : 'rien à préparer'}</span>
        </a>
      </li>
      {seesRequests ? (
        <li>
          <a className="gl-number" href="#gateaux-a-repondre" data-tone={waiting > 0 ? (overdue ? 'bad' : 'warn') : undefined}>
            <span className="gl-figure">{waiting}</span>
            <span className="gl-label">{waiting > 1 ? 'gâteaux sur mesure à répondre' : 'gâteau sur mesure à répondre'}</span>
            <span className="gl-sub">{oldest ? `la plus ancienne ${oldest}` : 'aucune en attente'}</span>
          </a>
        </li>
      ) : (
        <li>
          <a className="gl-number" href="/commandes/?onglet=demain">
            <span className="gl-figure">{tomorrow.pickups}</span>
            <span className="gl-label">{tomorrow.pickups > 1 ? 'cueillettes demain' : 'cueillette demain'}</span>
            <span className="gl-sub">{plural(tomorrow.pieces, 'pièce', 'pièces')}</span>
          </a>
        </li>
      )}
    </ul>
  )
}

export function PrepList({ rows }) {
  return (
    <section aria-labelledby="a-preparer" className="gl-section">
      <h2 id="a-preparer">À préparer aujourd’hui</h2>
      {!rows.length ? (
        <p className="empty">Rien à préparer pour les cueillettes d’aujourd’hui.</p>
      ) : (
        <ul className="gl-prep">
          {rows.map((r) => {
            const pct = r.total ? Math.round((r.done / r.total) * 100) : 0
            return (
              <li key={r.key} data-done={r.done >= r.total ? '' : undefined}>
                <span className="gl-prep-qty">{r.total}</span>
                <span className="gl-prep-name">
                  {r.title}
                  {r.variant ? <small> · {r.variant}</small> : null}
                  {r.messages ? <span className="tag">✎ {plural(r.messages, 'message à écrire', 'messages à écrire')}</span> : null}
                </span>
                <span className="gl-prep-done">
                  {r.done >= r.total ? '✓ prêt' : `${r.done} prêt${r.done > 1 ? 's' : ''}`}
                  <span className="gl-bar" aria-hidden="true">
                    <span style={{ width: `${pct}%` }} />
                  </span>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

// The three nearest pickups only (a long list pushed the day's pickups out of sight); the rest are one tap away.
const SHOWN = 3

export function RequestsWaiting({ requests: all, total = all.length, now, byLink = false }) {
  const c = atelierCopy('fr')
  const requests = all.slice(0, SHOWN)
  return (
    <section aria-labelledby="gateaux-a-repondre" className="gl-section">
      <h2 id="gateaux-a-repondre">Gâteaux sur mesure à répondre {total > 0 && <span className="badge">{total}</span>}</h2>
      {!requests.length ? (
        <p className="empty">Aucune demande de gâteau en attente.</p>
      ) : (
        <ul className="gl-requests">
          {requests.map((r) => {
            const sk = sketchOf(r.details)
            const rest = detailsRest(r.details)
            const flavour = r.flavour || ''
            const color = (c.flavours.find((f) => f[1].toLowerCase() === flavour.toLowerCase()) || c.flavours[4])[2]
            return (
              <li key={r.id} className="gl-request">
                {sk ? (
                  <div className="gl-sketch" aria-hidden="true">
                    <Sketch
                      s={{
                        occasion: r.occasion,
                        guests: r.guests || 10,
                        shape: sk.shape,
                        decor: sk.decor,
                        cream: sk.cream,
                        message: r.cakeMessage || '',
                      }}
                      c={c}
                      flavourColor={color}
                    />
                  </div>
                ) : (
                  <div className="gl-sketch gl-sketch-none" aria-hidden="true">
                    <span>Sans dessin</span>
                  </div>
                )}
                <div className="gl-request-text">
                  <p className="gl-request-title">
                    {r.occasion || 'Gâteau'} · {r.guests ? `${r.guests} personnes` : '—'}
                  </p>
                  <p className="meta">
                    Pour le {shortDay(dayOf(r.eventDate))}
                    {flavour ? ` · ${flavour}` : ''}
                    {r.cakeMessage ? ` · « ${r.cakeMessage} »` : ''}
                  </p>
                  {sk ? (
                    <p className="meta">
                      {c.shapeWord[sk.shape]} · {(c.decors.find((d) => d[0] === sk.decor) || ['', ''])[1]} · crème {((c.creams.find((x) => x[0] === sk.cream) || ['', ''])[1] || '').toLowerCase()}
                    </p>
                  ) : null}
                  {rest ? <p className="meta gl-clip">{rest}</p> : null}
                  <p className="gl-request-tags">
                    {r.soon ? (
                      <span className="tag" data-tone="warn">
                        Bientôt
                      </span>
                    ) : null}
                    {r.hasAllergy ? (
                      <span className="tag" data-tone="bad">
                        ⚠ Allergie : appeler
                      </span>
                    ) : null}
                    <span className="tag">{ageText(r.createdAt, now)}</span>
                    {r.customer ? <span className="tag">{customerName(r.customer)}</span> : null}
                  </p>
                  <p className="gl-request-actions">
                    <a className="btn btn-primary" href={`/demandes/#demande-${r.id}`}>
                      {byLink ? 'Donner un prix' : 'Confirmer le prix'}
                    </a>
                    {r.customer?.phone ? (
                      <a className="btn" href={`tel:${r.customer.phone}`}>
                        Appeler
                      </a>
                    ) : null}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {total > requests.length ? (
        <p className="gl-more">
          <a className="btn" href="/demandes/">
            Voir les {total} demandes
          </a>
        </p>
      ) : null}
    </section>
  )
}

export function NextDays({ days }) {
  const max = Math.max(1, ...days.map((d) => d.pieces))
  return (
    <section aria-labelledby="prochains-jours" className="gl-section">
      <h2 id="prochains-jours">Les 7 prochains jours</h2>
      <ol className="gl-days">
        {days.map((d) => (
          <li key={d.iso}>
            <span className="gl-day-bar" aria-hidden="true">
              <span
                style={{
                  height: `${Math.max(4, Math.round((d.pieces / max) * 100))}%`,
                }}
                data-empty={d.pieces ? undefined : ''}
              />
            </span>
            <span className="gl-day-count">{d.pieces}</span>
            <span className="gl-day-name">{shortDay(d.iso).split(' ').slice(0, 2).join(' ')}</span>
            <span className="sr-only">
              {plural(d.pickups, 'cueillette', 'cueillettes')}, {plural(d.pieces, 'pièce', 'pièces')}
            </span>
          </li>
        ))}
      </ol>
      <p className="meta">Pièces à préparer par jour de cueillette, d’après les commandes déjà reçues.</p>
    </section>
  )
}

function Bars({ rows, unit }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="gl-bars">
      {rows.map((r) => (
        <li key={r.label}>
          <span className="gl-bars-label">{r.label}</span>
          <span className="gl-bars-track" aria-hidden="true">
            <span style={{ width: `${Math.round((r.value / max) * 100)}%` }} />
          </span>
          <span className="gl-bars-value">
            {r.value}
            <span className="sr-only"> {r.value > 1 ? unit[1] : unit[0]}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

export function Wants({ top, occasions, seesRequests }) {
  if (!top.length && !occasions.length) return null
  return (
    <section aria-labelledby="ce-que-les-gens-veulent" className="gl-section">
      <h2 id="ce-que-les-gens-veulent">Ce que les gens veulent</h2>
      <p className="meta">Les 30 derniers jours.</p>
      {top.length > 0 && (
        <>
          <h3>Les plus commandés</h3>
          <Bars rows={top.map((t) => ({ label: t.title, value: t.qty }))} unit={['pièce', 'pièces']} />
        </>
      )}
      {seesRequests && occasions.length > 0 && (
        <>
          <h3>Les occasions des gâteaux sur mesure</h3>
          <Bars rows={occasions.map((o) => ({ label: o.label, value: o.count }))} unit={['demande', 'demandes']} />
        </>
      )}
    </section>
  )
}
