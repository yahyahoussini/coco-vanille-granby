import Link from 'next/link'
import { money } from '@/lib/i18n'
import { mediaFile } from '@/lib/media'
import { fromPriceCents } from './offer'
import { productPath, Photo } from './Products'
import { Icon } from './Icon'

// « La vitrine qui tourne » (home): the shop's own cakes, one real photo each, on a display that turns as the
// customer swipes (motion.css: scroll-snap + animation-timeline: view(inline), no JavaScript), and turns by itself as the
// page scrolls past it, until someone touches it (data-turn, Motion.js). Without support or with reduced motion it is a
// plain swipe row of the same links. Only cakes with the owner's photo and a page.
const COPY = {
  fr: { title: 'La vitrine qui tourne', lead: 'De vraies photos. Touchez celui qui vous fait envie.', from: 'dès', hint: 'Glissez' },
  en: { title: 'The turning display', lead: 'Real photos. Tap the one you want.', from: 'from', hint: 'Swipe' },
  es: { title: 'La vitrina que gira', lead: 'Fotos reales. Toque el que le guste.', from: 'desde', hint: 'Deslice' },
}

export function CakeTurntable({ products = [], locale = 'fr', max = 12 }) {
  const c = COPY[locale] || COPY.fr
  const cakes = products
    .filter((p) => p.productionCategory === 'gateaux' && p.availability !== 'discontinued')
    .map((p) => ({ p, photo: (p.photos || []).find((m) => mediaFile(m, 'card')), href: productPath(p, locale) }))
    .filter((x) => x.photo && x.href)
    .slice(0, max)
  if (cakes.length < 4) return null
  return (
    <section className="turntable wrap" aria-labelledby="home-turntable">
      <div className="turntable-head" data-reveal="">
        <h2 id="home-turntable">{c.title}</h2>
        <p>{c.lead}</p>
      </div>
      <ul className="turntable-rail rail" aria-label={c.title} data-turn="">
        {cakes.map(({ p, photo, href }) => {
          const from = fromPriceCents(p)
          return (
            <li className="turntable-item" key={p.id}>
              <Link href={href}>
                <span className="turntable-plate">
                  <Photo media={photo} size="card" />
                </span>
                <span className="turntable-name">{p.title}</span>
                {from ? (
                  <span className="turntable-price">
                    {c.from} {money(from, locale)}
                  </span>
                ) : null}
              </Link>
            </li>
          )
        })}
      </ul>
      <p className="turntable-hint" aria-hidden="true">
        <Icon name="chevron-right" size={16} className="is-back" />
        {c.hint}
        <Icon name="chevron-right" size={16} />
      </p>
    </section>
  )
}
