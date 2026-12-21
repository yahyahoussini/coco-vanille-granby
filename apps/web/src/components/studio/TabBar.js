'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Icon } from '../site/Icon'

// Drawn icons (the site's own line icons), not typographic glyphs: easier to read at a glance.
const ICONS = { aujourdhui: 'home', commandes: 'box', vitrine: 'store', demandes: 'cake', avis: 'star', semaine: 'calendar', agence: 'info', plus: 'lines' }

// Bottom tab bar per role, 5 slots max, 64 px targets (16 §2.1, §3.0).
export function TabBar({ tabs, badges = {} }) {
  const path = usePathname() || '/'
  const clean = path.replace(/^\/studio/, '') || '/'
  const current = (href) => (href === '/' ? clean === '/' : clean.startsWith(href))
  return (
    <nav className="st-tabs" aria-label="Écrans">
      <ul>
        {tabs.map((t) => (
          <li key={t.key}>
            <Link href={t.href} aria-current={current(t.href) ? 'page' : undefined}>
              <span aria-hidden="true" className="st-tab-icon">
                <Icon name={ICONS[t.key] || 'lines'} size={24} />
              </span>
              <span>
                {t.label}
                {badges[t.key] ? (
                  <span className="badge">
                    {badges[t.key]}
                    <span className="sr-only"> en attente</span>
                  </span>
                ) : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
