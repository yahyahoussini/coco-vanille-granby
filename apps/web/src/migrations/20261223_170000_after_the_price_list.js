// Data only (no schema change): what the owner's price list and the new hours (20261223_120000) left behind in a site that
// is already live, corrected once by deploy.sh after its database dump. The old and new words, and the reasons, are in
// seed/tidy-2026-12-23.js; a fresh install gets the same words from the seed files.
//   1. the site's answers: an answer changes only while it is still the seed's old sentence, word for word;
//   2. the pages: the day the hours were read, the sentence on photos (« À propos »), and « Mis à jour » with its note on
//      every page whose words changed; a page edited since the launch keeps its own date and note;
//   3. the Journal: the shop's hours quoted in its posts (Sunday closes at 16 h), with the day they were read;
//   4. products: the raspberry cake described as in its photo; the Halloween cake off the menu (« Remettre en vente » in
//      Studio brings it back);
//   5. Pinterest's code for the site, if none is saved yet.
// down() changes nothing back: the dump taken before migrating is the way back.
import { PROPOSALS } from '../lib/facts-proposals.js'
import { releaseInstant } from '../lib/journal.js'
import { frTypo, frenchCopy } from '../lib/typo.js'
import { seedHash } from '../seed/journal-data.js'
import { OLD_ANSWERS, OUT_OF_SEASON, PAGE_NOTES, PINTEREST_CODE, POST_NOTE, READ_AGAIN, fixPageDeep, fixPostDeep, fixPostSource, fixSentences, isOldAnswer } from '../seed/tidy-2026-12-23.js'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const COPY = ['title', 'description', 'h1', 'answer', 'sections', 'faq']
// The fields of a document whose text the fix changes.
const changes = (doc, fix) => {
  const data = {}
  for (const field of COPY) {
    if (doc[field] === undefined) continue
    const next = fix(doc[field])
    if (!same(next, doc[field])) data[field] = next
  }
  return data
}

export async function up({ payload, req }) {
  const SYS = { overrideAccess: true, depth: 0, req }
  const read = (collection, id, locale) => payload.findByID({ collection, id, locale, fallbackLocale: false, ...SYS })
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

  // 2. Pages. « Edited since the launch »: a content date later than the seed's last one.
  const LAUNCH = '2026-11-04T23:59:59.999Z'
  const pages = await payload.find({ collection: 'pages', limit: 200, pagination: false, ...SYS })
  for (const { id, key, contentUpdatedAt } of pages.docs) {
    const note = !contentUpdatedAt || new Date(contentUpdatedAt).toISOString() <= LAUNCH ? PAGE_NOTES[key] : null
    let changed = false
    for (const locale of ['fr', 'en']) {
      const doc = await read('pages', id, locale)
      if (!doc.title) continue
      const data = changes(doc, (value) => fixPageDeep(value, locale))
      if (note) Object.assign(data, { changeNote: locale === 'fr' ? frTypo(note.fr) : note.en, contentUpdatedAt: `${READ_AGAIN}T16:00:00.000Z` })
      if (!Object.keys(data).length) continue
      await payload.update({ collection: 'pages', id, locale, data: { ...data, _status: 'published' }, ...SYS })
      changed = true
    }
    if (changed) log.push(`page ${key}`)
  }

  // 3. Journal. A post still as the seed wrote it keeps that mark (seedHash follows the new text), one edited in Studio
  // stays « edited »: only its hours change.
  const hashOf = ({ fr, en }) => seedHash({ ...fr, fr, en })
  const posts = await payload.find({ collection: 'posts', limit: 200, pagination: false, ...SYS })
  for (const { id } of posts.docs) {
    const before = { fr: await read('posts', id, 'fr'), en: await read('posts', id, 'en') }
    const untouched = Boolean(before.fr.seedHash) && before.fr.seedHash === hashOf(before)
    const sources = (before.fr.sources || []).map(fixPostSource)
    let changed = false
    for (const locale of ['fr', 'en']) {
      const data = changes(before[locale], fixPostDeep)
      if (locale === 'fr' && !same(sources, before.fr.sources || [])) data.sources = sources
      if (!Object.keys(data).length) continue
      await payload.update({ collection: 'posts', id, locale, data, ...SYS })
      changed = true
    }
    if (!changed) continue
    const stamp = { contentUpdatedAt: releaseInstant(READ_AGAIN).toISOString() }
    if (untouched) {
      await payload.update({ collection: 'posts', id, locale: 'fr', data: { changeNote: frenchCopy(POST_NOTE.fr) }, ...SYS })
      if (before.en.title) await payload.update({ collection: 'posts', id, locale: 'en', data: { changeNote: POST_NOTE.en }, ...SYS })
      stamp.seedHash = hashOf({ fr: await read('posts', id, 'fr'), en: await read('posts', id, 'en') })
    }
    await payload.update({ collection: 'posts', id, locale: 'fr', data: stamp, ...SYS })
    log.push(`post ${before.fr.key}${untouched ? '' : ' (edited in Studio: hours only)'}`)
  }

  // 4. Products.
  const raspberry = await payload.find({ collection: 'products', where: { slug: { equals: 'gateau-aux-framboises' } }, locale: 'fr', limit: 1, ...SYS })
  for (const { id } of raspberry.docs) {
    for (const locale of ['fr', 'en']) {
      const doc = await read('products', id, locale)
      const summary = fixSentences(doc.summary, locale)
      if (summary === doc.summary) continue
      await payload.update({ collection: 'products', id, locale, data: { summary, _status: doc._status || 'published' }, ...SYS })
      log.push(`description ${doc.slug}`)
    }
  }
  const gone = await payload.find({ collection: 'products', where: { slug: { in: OUT_OF_SEASON } }, locale: 'fr', limit: 10, ...SYS })
  for (const doc of gone.docs) {
    if (doc.availability === 'discontinued') continue
    await payload.update({ collection: 'products', id: doc.id, locale: 'fr', data: { availability: 'discontinued', soldOutUntil: null, vitrine: false, _status: doc._status || 'published' }, ...SYS })
    log.push(`off the menu ${doc.slug}`)
  }

  // 5. Pinterest.
  const codes = await payload.findGlobal({ slug: 'site-codes', ...SYS })
  if (!codes.pinterest) {
    await payload.updateGlobal({ slug: 'site-codes', data: { pinterest: PINTEREST_CODE }, ...SYS })
    log.push('pinterest code')
  }
  if (log.length) payload.logger.info(`after the price list: ${log.join('; ')}`)
}

export async function down() {}
