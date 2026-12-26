import Link from 'next/link'
import { t } from '@/lib/i18n'
import { latestFor, postPath, photoKnown } from '@/lib/journal'
import { mediaFile } from '@/lib/media'
import { StockPhoto } from './StockPhoto'
import { Photo } from './Products'

// « À lire dans le journal »: up to three served posts about this page (its key in their related pages), newest
// first, each linked by its own title. `posts`: the served posts of this language (lib/data.js getServedPosts).
// One line per post: its picture and its title (styles: journal.css .journal-links, visual.css).
export function JournalLinks({ pageKey, locale, posts = [] }) {
  const list = latestFor(posts, pageKey).filter((p) => postPath(p, locale))
  if (!pageKey || !list.length) return null
  return (
    <nav aria-labelledby="journal-links" className="wrap related journal-links">
      <h2 id="journal-links">{t(locale).journal.readAlso}</h2>
      <ul>
        {list.map((p) => (
          <li key={p.id}>
            <Link href={postPath(p, locale)}>
              <span className="journal-links-media" aria-hidden="true">
                {p.hero && mediaFile(p.hero, 'card') ? <Photo media={{ ...p.hero, alt: '' }} size="card" /> : <StockPhoto name={photoKnown(p.photo) ? p.photo : 'hero'} locale={locale} decorative sizes="72px" />}
              </span>
              <span>{p.h1}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
