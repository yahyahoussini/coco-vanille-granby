import Link from 'next/link'
import { t } from '@/lib/i18n'
import { PAGES, pathFor } from '@/lib/routes'
import { pagePhotoKey, productPhotoKey } from '@/lib/photos'
import { mediaFile } from '@/lib/media'
import { StockPhoto } from './StockPhoto'
import { Icon } from './Icon'
import { Photo, productPath } from './Products'

// « À consulter aussi »: the registry pages under this one (00 §5.2 tree), when the site answers them: round pictures on
// one swipe line, the page's own picture and its name (styles: visual.css .related-line). A page without a picture
// (allergens) shows an icon.
export function RelatedPages({ pageKey, locale, served }) {
  const s = t(locale)
  const children = PAGES.filter((p) => p.parent === pageKey && p.status !== 'utility' && pathFor(p.key, locale) && (!served || served.has(p.key)))
  if (!pageKey || pageKey === 'home' || !children.length) return null
  return (
    <nav aria-labelledby="related-pages" className="wrap related related-line">
      <h2 id="related-pages">{s.related}</h2>
      <ul className="rail">
        {children.map((p) => (
          <li key={p.key}>
            <Link href={pathFor(p.key, locale)}>
              <span className="related-disc" aria-hidden="true">
                {pagePhotoKey(p.key) ? <StockPhoto name={pagePhotoKey(p.key)} locale={locale} decorative sizes="112px" /> : <Icon name={p.key === 'allergenes' ? 'leaf' : 'sparkles'} size={30} />}
              </span>
              <span className="related-name">{s.pageNames[p.key] || s.nav[p.key]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

// « À goûter aussi » under a product: the next ones on the menu (offer.js nextProducts), a round picture and a name each.
export function RelatedProducts({ products = [], locale }) {
  const shown = products.filter((p) => productPath(p, locale))
  if (!shown.length) return null
  return (
    <nav aria-labelledby="related-products" className="wrap related related-line related-products">
      <h2 id="related-products">{t(locale).siblings}</h2>
      <ul className="rail">
        {shown.map((p) => {
          const photo = (p.photos || []).find((m) => mediaFile(m, 'card'))
          return (
            <li key={p.id}>
              <Link href={productPath(p, locale)} prefetch={false}>
                <span className="related-disc" aria-hidden="true">
                  {photo ? <Photo media={photo} size="card" /> : <StockPhoto name={productPhotoKey(p)} locale={locale} decorative sizes="112px" />}
                </span>
                <span className="related-name">{p.title}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
