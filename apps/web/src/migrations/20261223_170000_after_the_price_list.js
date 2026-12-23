// Data only (no schema change): what the owner's price list and the new hours (20261223_120000) left behind in a site that
// is already live, corrected once by deploy.sh after its database dump. The texts and the reasons are in
// seed/tidy-2026-12-23.js; a fresh install gets the same words from lib/facts-proposals.js and journal-posts.json.
//   1. the site's answers: an answer changes only while it is still the seed's old sentence, word for word;
//   2. the Journal: the shop's hours quoted in its posts (Sunday closes at 16 h) with the day they were read, and the
//      « Mis à jour » date of those posts;
//   3. the Halloween cake leaves the menu (« Remettre en vente » in Studio brings it back);
//   4. Pinterest's code for the site, if none is saved yet.
// down() changes nothing back: the dump taken before migrating is the way back.
import { PROPOSALS } from '../lib/facts-proposals.js'
import { releaseInstant } from '../lib/journal.js'
import { frenchCopy } from '../lib/typo.js'
import { seedHash } from '../seed/journal-data.js'
import { OLD_ANSWERS, OUT_OF_SEASON, PINTEREST_CODE, POSTS_UPDATED, POST_NOTE, fixPostDeep, fixPostSource, isOldAnswer } from '../seed/tidy-2026-12-23.js'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const COPY = ['title', 'description', 'h1', 'answer', 'sections', 'faq']

export async function up({ payload, req }) {
  const SYS = { overrideAccess: true, depth: 0, req }
  const log = []

  // 1. Answers.
  const facts = await payload.find({ collection: 'site-facts', where: { key: { in: Object.keys(OLD_ANSWERS) } }, limit: 100, pagination: false, ...SYS })
  for (const row of facts.docs) {
    const data = {}
    for (const locale of ['fr', 'en']) if (isOldAnswer(row.key, locale, row[locale])) data[locale] = PROPOSALS[row.key][locale]
    if (!Object.keys(data).length) continue
    await payload.update({ collection: 'site-facts', id: row.id, data, ...SYS })
    log.push(`answer ${row.key}`)
  }

  // 2. Journal. A post still as the seed wrote it keeps that mark (seedHash follows the new text), one edited in Studio
  // stays « edited »: only its hours change.
  const read = (id, locale) => payload.findByID({ collection: 'posts', id, locale, fallbackLocale: false, ...SYS })
  const posts = await payload.find({ collection: 'posts', limit: 200, pagination: false, ...SYS })
  for (const { id } of posts.docs) {
    const before = { fr: await read(id, 'fr'), en: await read(id, 'en') }
    const hashOf = ({ fr, en }) => seedHash({ ...fr, fr, en })
    const untouched = Boolean(before.fr.seedHash) && before.fr.seedHash === hashOf(before)
    const sources = (before.fr.sources || []).map(fixPostSource)
    const shared = same(sources, before.fr.sources || []) ? {} : { sources }
    let changed = Object.keys(shared).length > 0
    for (const locale of ['fr', 'en']) {
      const data = locale === 'fr' ? { ...shared } : {}
      for (const field of COPY) {
        const next = fixPostDeep(before[locale][field])
        if (next !== undefined && !same(next, before[locale][field])) data[field] = next
      }
      if (!Object.keys(data).length) continue
      changed = true
      await payload.update({ collection: 'posts', id, locale, data, ...SYS })
    }
    if (!changed) continue
    const stamp = { contentUpdatedAt: releaseInstant(POSTS_UPDATED).toISOString() }
    if (untouched) {
      await payload.update({ collection: 'posts', id, locale: 'fr', data: { changeNote: frenchCopy(POST_NOTE.fr) }, ...SYS })
      if (before.en.title) await payload.update({ collection: 'posts', id, locale: 'en', data: { changeNote: POST_NOTE.en }, ...SYS })
      stamp.seedHash = hashOf({ fr: await read(id, 'fr'), en: await read(id, 'en') })
    }
    await payload.update({ collection: 'posts', id, locale: 'fr', data: stamp, ...SYS })
    log.push(`post ${before.fr.key}${untouched ? '' : ' (edited in Studio: hours only)'}`)
  }

  // 3. Off the menu, like « Retirer de la carte » in Studio.
  const gone = await payload.find({ collection: 'products', where: { slug: { in: OUT_OF_SEASON } }, locale: 'fr', limit: 10, ...SYS })
  for (const doc of gone.docs) {
    if (doc.availability === 'discontinued') continue
    await payload.update({ collection: 'products', id: doc.id, locale: 'fr', data: { availability: 'discontinued', soldOutUntil: null, vitrine: false, _status: doc._status || 'published' }, ...SYS })
    log.push(`off the menu ${doc.slug}`)
  }

  // 4. Pinterest.
  const codes = await payload.findGlobal({ slug: 'site-codes', ...SYS })
  if (!codes.pinterest) {
    await payload.updateGlobal({ slug: 'site-codes', data: { pinterest: PINTEREST_CODE }, ...SYS })
    log.push('pinterest code')
  }
  if (log.length) payload.logger.info(`after the price list: ${log.join('; ')}`)
}

export async function down() {}
