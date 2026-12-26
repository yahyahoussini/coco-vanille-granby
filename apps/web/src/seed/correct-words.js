// How a data migration corrects the sentences of a live site (src/migrations/20261223_200000, 20261225_200000). The old words
// are written beside the new ones and compared whatever their spaces: a sentence the shop has rewritten is left alone, and so
// is an answer it has checked (« C'est bon ») or a page it has taken off the site. Running it twice changes nothing more.
import { frTypo, frenchCopy } from '../lib/typo.js'
import { seedHash } from './journal-data.js'

const LOCALES = ['fr', 'en']
const COPY = ['title', 'description', 'h1', 'answer', 'sections', 'faq']
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
// The same words, whatever spaces were saved (a no-break space before « : », « $ » or « h »).
const plain = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const has = (text, words) => plain(text).includes(plain(words))
// Every string of a section, a question or a whole page, without the row ids.
const strings = (value) => {
  if (typeof value === 'string') return [plain(value)]
  if (!value || typeof value !== 'object') return []
  return Object.entries(value).flatMap(([key, v]) => (key === 'id' ? [] : strings(v)))
}

// What to do with one text in one language: the pairs as patterns, typeset like the text they are looked for in.
const rulesOf = ({ pairs = [], gone = [] }, typeset) => ({
  pairs: pairs.map(([from, to]) => ({ from: new RegExp(typeset(from).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'g'), to: typeset(to), grows: has(to, from) })),
  gone: gone.map((block) => block.map((s) => plain(typeset(s)))),
})
const isGone = (value, gone) => gone.some((block) => same(strings(value).sort(), [...block].sort()))
// `grows`: the new words begin with the old ones (« L’âge minimum des participants: à partir de 8 ans »), so once they are
// there they are not written a second time.
const correct = (value, rules) => {
  if (typeof value === 'string') return rules.pairs.reduce((text, { from, to, grows }) => (grows && has(text, to) ? text : text.replace(from, () => to)), value)
  if (Array.isArray(value)) return value.filter((v) => !isGone(v, rules.gone)).map((v) => correct(v, rules))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, correct(v, rules)]))
  return value
}
// The fields that change, and how many sentences are neither the old one nor the new one: the shop's own words.
const changesOf = (doc, rules, fields = COPY) => {
  const data = {}
  for (const field of fields) {
    if (doc[field] === undefined) continue
    const next = correct(doc[field], rules)
    if (!same(next, doc[field])) data[field] = next
  }
  const text = strings(fields.map((field) => data[field] ?? doc[field])).join('\n')
  const kept = rules.pairs.filter(({ to }) => !text.includes(plain(to))).length + rules.gone.filter(([first]) => text.includes(first)).length
  return { data, kept }
}

// `answers`, `pages`, `posts`: as in 20261223_200000. `products`: the slugs whose description ends with `ending`.
export async function correctWords({ payload, req }, { name, day, answers = {}, pages = {}, posts = {}, products = [], ending = { fr: [], en: [] } }) {
  const SYS = { overrideAccess: true, depth: 0, req }
  const read = (collection, id, locale, opts = {}) => payload.findByID({ collection, id, locale, fallbackLocale: false, ...SYS, ...opts })
  const all = async (collection, keys) => (await payload.find({ collection, where: { key: { in: keys } }, limit: 200, pagination: false, ...SYS })).docs
  const changed = []
  const left = []
  // New words of a published page or product, { fr: data, en: data }. payload.update starts from the newest version: with a
  // draft waiting in Studio, it would publish that draft. The published row is then written by itself, every language at
  // once, as Payload does when it publishes.
  const publish = async (collection, id, byLocale, shared = {}) => {
    const locales = Object.keys(byLocale)
    if ((await read(collection, id, 'fr', { draft: true }))._status !== 'draft') {
      for (const locale of locales) await payload.update({ collection, id, locale, data: { ...byLocale[locale], ...shared, _status: 'published' }, ...SYS })
      return ''
    }
    const row = await payload.db.findOne({ collection, where: { id: { equals: id } }, req })
    for (const locale of locales) for (const [field, value] of Object.entries(byLocale[locale])) row[field] = { ...row[field], [locale]: value }
    await payload.db.updateOne({ collection, id, data: { ...row, ...shared }, req })
    return ' (its draft in Studio left as it is)'
  }

  // 1. Answers: only one still « À vérifier » in Studio, and still the agency's sentence.
  for (const row of await all('site-facts', Object.keys(answers))) {
    const data = {}
    for (const locale of LOCALES) {
      const [from, to] = answers[row.key][locale]
      if (plain(row[locale]) === plain(to)) continue
      if (row.proposed && !row.verifiedAt && plain(row[locale]) === plain(from)) data[locale] = to
      else left.push(`answer ${row.key} ${locale}`)
    }
    if (!Object.keys(data).length) continue
    await payload.update({ collection: 'site-facts', id: row.id, data, ...SYS })
    changed.push(`answer ${row.key}`)
  }

  // 2. Pages.
  for (const { id, key, _status, contentUpdatedAt } of await all('pages', Object.keys(pages))) {
    // An update with _status « published » would put back online a page the shop has taken off.
    if (_status !== 'published') {
      left.push(`page ${key} (not published)`)
      continue
    }
    const { note, ...pairs } = pages[key]
    const byLocale = {}
    for (const locale of LOCALES) {
      const doc = await read('pages', id, locale)
      if (!doc.title) continue
      const typeset = locale === 'fr' ? frTypo : (s) => s
      const { data, kept } = changesOf(doc, rulesOf({ pairs: pairs[locale] }, typeset))
      if (kept) left.push(`page ${key} ${locale} (${kept})`)
      if (!Object.keys(data).length) continue
      if (note && plain(doc.changeNote) === plain(note[locale][0])) data.changeNote = typeset(note[locale][1])
      byLocale[locale] = data
    }
    const locales = Object.keys(byLocale)
    if (!locales.length) continue
    const noon = `${day}T16:00:00.000Z`
    const shared = locales.some((locale) => byLocale[locale].changeNote) && new Date(contentUpdatedAt || 0) < new Date(noon) ? { contentUpdatedAt: noon } : {}
    changed.push(`page ${key}${await publish('pages', id, byLocale, shared)}`)
  }

  // 3. Journal. A post still as the seed wrote it keeps that mark (seedHash follows the new text), one edited in Studio stays
  // « edited »: only the agency's sentences change.
  const hashOf = ({ fr, en }) => seedHash({ ...fr, fr, en })
  for (const { id, key } of await all('posts', Object.keys(posts))) {
    const { gone = {}, sources: swaps = [], more = [], ...pairs } = posts[key]
    const before = { fr: await read('posts', id, 'fr'), en: await read('posts', id, 'en') }
    const untouched = Boolean(before.fr.seedHash) && before.fr.seedHash === hashOf(before)
    const listed = before.fr.sources || []
    const sources = listed.map((s) => {
      const found = swaps.find(([label]) => plain(label) === plain(s.label))
      return found ? { ...s, ...found[1] } : s
    })
    if (!same(sources, listed)) sources.push(...more)
    let done = false
    for (const locale of LOCALES) {
      if (!before[locale].title) continue
      const { data, kept } = changesOf(before[locale], rulesOf({ pairs: pairs[locale], gone: gone[locale] }, locale === 'fr' ? frenchCopy : (s) => s))
      if (kept) left.push(`post ${key} ${locale} (${kept})`)
      if (locale === 'fr' && !same(sources, listed)) data.sources = sources
      if (!Object.keys(data).length) continue
      await payload.update({ collection: 'posts', id, locale, data, ...SYS })
      done = true
    }
    if (!done) continue
    if (untouched) await payload.update({ collection: 'posts', id, locale: 'fr', data: { seedHash: hashOf({ fr: await read('posts', id, 'fr'), en: await read('posts', id, 'en') }) }, ...SYS })
    changed.push(`post ${key}`)
  }

  // 4. Products. One that is not on the site (taken off, or a draft never published) is not put there.
  const logs = await payload.find({ collection: 'products', where: { slug: { in: products } }, locale: 'fr', limit: products.length || 1, pagination: false, ...SYS })
  for (const { id, slug, _status } of logs.docs) {
    if (_status !== 'published') {
      left.push(`product ${slug} (not published)`)
      continue
    }
    const byLocale = {}
    for (const locale of LOCALES) {
      const doc = await read('products', id, locale)
      if (!doc.summary) continue
      const { data, kept } = changesOf(doc, rulesOf({ pairs: ending[locale] }, locale === 'fr' ? frTypo : (s) => s), ['summary'])
      if (kept) left.push(`product ${slug} ${locale}`)
      if (Object.keys(data).length) byLocale[locale] = data
    }
    if (Object.keys(byLocale).length) changed.push(`product ${slug}${await publish('products', id, byLocale)}`)
  }

  // One line: what changed, and what the shop had already made its own (with the number of sentences).
  if (changed.length || left.length) payload.logger.info(`${name}: changed ${changed.join(', ') || 'nothing'}; left alone ${left.join(', ') || 'nothing'}`)
}
