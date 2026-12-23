// The data migration of 2026-12-23 at 20 h (src/migrations/20261223_200000_words_that_match_the_shop.js), run on a stand-in
// for Payload: a site as it was that morning ends with the seed's own words, and what the shop has made its own stays.
// A sentence corrected again later changes in the seed AND in a new migration: a live site never reads the seed.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ANSWERS, LOG_ENDING, LOGS, PAGES, POSTS, up } from '../../src/migrations/20261223_200000_words_that_match_the_shop.js'
import { PROPOSALS } from '../../src/lib/facts-proposals.js'
import { frTypo, frenchCopy } from '../../src/lib/typo.js'
import { journalPosts, seedHash } from '../../src/seed/journal-data.js'
import { pages } from '../../src/seed/content.js'
import { NEW_PRODUCTS, EXISTING_PRODUCTS } from '../../src/seed/catalogue-data.js'

const LOCALES = ['fr', 'en']
const LOCALIZED = new Set(['title', 'description', 'h1', 'answer', 'sections', 'faq', 'changeNote', 'slug', 'summary'])
const each = (value, fix) => (typeof value === 'string' ? fix(value) : Array.isArray(value) ? value.map((v) => each(v, fix)) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, each(v, fix)])) : value)
const reversed = (value, pairs, typeset) => each(value, (text) => pairs.reduce((out, [from, to]) => out.replaceAll(typeset(to), typeset(from)), text))
const typesetFor = (locale, french) => (locale === 'fr' ? french : (s) => s)
// { fr: copy, en: copy } → each localized field with its languages side by side, as the database holds it.
const row = (base, locales) => {
  const out = { ...base }
  for (const locale of LOCALES) for (const [k, v] of Object.entries(locales[locale] || {})) out[k] = LOCALIZED.has(k) ? { ...out[k], [locale]: structuredClone(v) } : v
  return out
}

const logOf = (slug) => [...NEW_PRODUCTS, ...EXISTING_PRODUCTS].find((p) => p.title.normalize('NFD').replace(/[^\w ]/g, '').toLowerCase().replaceAll(' ', '-') === slug)

// The site as the seed writes it today, and as it was that morning (the new sentences turned back into the old ones).
const seeded = () => ({
  'site-facts': Object.keys(ANSWERS).map((key, i) => ({ id: i + 1, key, ...PROPOSALS[key], proposed: true, verifiedAt: null })),
  pages: Object.keys(PAGES).map((key, i) => row({ id: i + 1, key, _status: 'published' }, pages.find((p) => p.key === key).locales)),
  posts: Object.keys(POSTS).map((key, i) => { const p = journalPosts().find((x) => x.key === key); return row({ id: i + 1, key, category: p.category, publishedAt: p.publishedAt, photo: p.photo, related: p.related, sources: p.sources, seedHash: seedHash(p) }, { fr: p.fr, en: p.en }) }),
  products: LOGS.map((slug, i) => { const p = logOf(slug); return row({ id: i + 1, _status: 'published' }, { fr: { slug, title: p.title, summary: frTypo(`${p.fr} ${p.tail.fr}`) }, en: { title: p.en, summary: `${p.enText} ${p.tail.en}` } }) }),
})
const oldBlock = (strings) => (strings.length === 1 ? { item: strings[0] } : strings.length === 2 ? { question: strings[0], answer: strings[1] } : { heading: strings[0], answer: strings[1], body: strings[2] })
const thatMorning = () => {
  const site = seeded()
  for (const fact of site['site-facts']) for (const locale of LOCALES) fact[locale] = ANSWERS[fact.key][locale][0]
  for (const page of site.pages) {
    const { note } = PAGES[page.key]
    for (const locale of LOCALES) {
      const typeset = typesetFor(locale, frTypo)
      for (const field of ['description', 'answer', 'sections', 'faq']) page[field][locale] = reversed(page[field][locale], PAGES[page.key][locale], typeset)
      if (note) page.changeNote[locale] = typeset(note[locale][0])
    }
    if (note) page.contentUpdatedAt = '2026-11-03T16:00:00.000Z'
  }
  for (const post of site.posts) {
    const { gone, sources, more = [] } = POSTS[post.key]
    for (const locale of LOCALES) {
      const typeset = typesetFor(locale, frenchCopy)
      for (const field of ['description', 'answer', 'sections', 'faq']) post[field][locale] = reversed(post[field][locale], POSTS[post.key][locale], typeset)
      if (!gone) continue
      const [section, item, question] = gone[locale].map((block) => typeset(oldBlock(block)))
      post.sections[locale].splice(1, 0, section)
      post.sections[locale].at(-1).list.splice(3, 0, item)
      post.faq[locale].splice(2, 0, question)
    }
    post.sources = post.sources.slice(0, post.sources.length - more.length).map((s) => { const swap = sources.find(([, to]) => to.label === s.label); return swap ? { ...s, label: swap[0], date: '2026-12-23' } : s })
    post.seedHash = seedHash({ ...post, fr: view(post, 'fr'), en: view(post, 'en') })
  }
  for (const log of site.products) for (const locale of LOCALES) log.summary[locale] = reversed(log.summary[locale], LOG_ENDING[locale], typesetFor(locale, frTypo))
  return site
}

const view = (doc, locale) => Object.fromEntries(Object.entries(doc).map(([k, v]) => [k, structuredClone(LOCALIZED.has(k) ? v?.[locale] : v)]))
// Payload as the migration uses it. `drafts`: a newer draft of a page or a product, by id; like Payload, `update` starts from
// it and publishes it.
const DRAFTED = ['pages', 'products']
function standIn(site, drafts = {}) {
  const lines = []
  let writes = 0
  const get = (collection, id) => site[collection].find((d) => d.id === id)
  return {
    lines,
    writes: () => writes,
    logger: { info: (line) => lines.push(line) },
    find: async ({ collection, where }) => {
      const [[field, { in: values }]] = Object.entries(where)
      return { docs: (site[collection] || []).map((d) => (collection === 'site-facts' ? { ...d } : view(d, 'fr'))).filter((d) => values.includes(d[field])) }
    },
    findByID: async ({ collection, id, locale, draft }) => view((draft && drafts[id]) || get(collection, id), locale),
    update: async ({ collection, id, locale, data }) => {
      writes += 1
      const doc = Object.assign(get(collection, id), DRAFTED.includes(collection) ? drafts[id] : {})
      for (const [k, v] of Object.entries(data)) doc[k] = LOCALIZED.has(k) ? { ...doc[k], [locale]: v } : v
    },
    db: {
      findOne: async ({ collection, where }) => structuredClone(get(collection, where.id.equals)),
      updateOne: async ({ collection, id, data }) => { writes += 1; Object.assign(get(collection, id), data) },
    },
  }
}
const run = async (site, drafts) => {
  const payload = standIn(site, drafts)
  await up({ payload, req: {} })
  return payload
}
const pageOf = (site, key) => site.pages.find((p) => p.key === key)

test('a live site gets the words of a fresh install: answers, pages, posts, Yule logs, French and English', async () => {
  const site = thatMorning()
  assert.notDeepEqual(site, seeded())
  const { lines } = await run(site)
  const fresh = seeded()
  for (const collection of Object.keys(fresh)) assert.deepEqual(site[collection], fresh[collection], collection)
  assert.equal(lines.length, 1)
  assert.match(lines[0], /changed answer liste-patisseries, .*page carte, .*post ateliers-creatifs-coco-vanille, .*product buche-aux-rosaces; left alone nothing$/)
  assert.ok(site.products.every((p) => !/précommander|pre-order/.test(JSON.stringify(p.summary))))
})

test('a second run, a fresh install and an empty database: nothing written, nothing logged', async () => {
  const site = thatMorning()
  await run(site)
  for (const again of [site, seeded(), {}]) {
    const payload = await run(again)
    assert.equal(payload.writes(), 0)
    assert.deepEqual(payload.lines, [])
  }
})

test('an answer the shop has checked or rewritten stays, and the log says so', async () => {
  const site = thatMorning()
  const fact = (key) => site['site-facts'].find((f) => f.key === key)
  Object.assign(fact('prix-patisseries'), { proposed: false, verifiedAt: '2026-12-23T19:00:00.000Z' })
  fact('pain-quantite').fr = 'Oui, dès 10 pains.'
  const { lines } = await run(site)
  assert.equal(fact('prix-patisseries').fr, ANSWERS['prix-patisseries'].fr[0])
  assert.equal(fact('pain-quantite').fr, 'Oui, dès 10 pains.')
  assert.equal(fact('pain-quantite').en, ANSWERS['pain-quantite'].en[1])
  assert.equal(fact('heures-fetes').fr, ANSWERS['heures-fetes'].fr[1])
  assert.match(lines[0], /left alone .*answer prix-patisseries fr, answer prix-patisseries en, answer pain-quantite fr/)
})

test('a sentence the shop has rewritten stays; the agency’s sentences around it are corrected, whatever their spaces', async () => {
  const site = thatMorning()
  const page = pageOf(site, 'faq')
  const own = 'Pour 20 personnes, appelez-nous : on vous conseille.'
  page.sections.fr[2].answer = own
  page.faq.fr = each(page.faq.fr, (s) => s.replace(/\u00a0/g, ' '))
  const { lines } = await run(site)
  assert.equal(page.sections.fr[2].answer, own)
  assert.match(page.faq.fr.find((f) => /sans noix/.test(f.question)).answer, /La page Allergènes indique, produit par produit/)
  assert.match(lines[0], /left alone page faq fr \(1\)$/)
})

test('a note the shop has written stays, and so does a later « Mis à jour »', async () => {
  const site = thatMorning()
  const page = pageOf(site, 'allergenes')
  page.changeNote.fr = 'Note de la boutique.'
  page.contentUpdatedAt = '2026-12-24T12:00:00.000Z'
  await run(site)
  assert.equal(page.changeNote.fr, 'Note de la boutique.')
  assert.equal(page.changeNote.en, PAGES.allergenes.note.en[1])
  assert.equal(page.contentUpdatedAt, '2026-12-24T12:00:00.000Z')
})

test('a page taken off the site is not put back online', async () => {
  const site = thatMorning()
  const page = pageOf(site, 'buches')
  page._status = 'draft'
  const before = structuredClone(page)
  const { lines } = await run(site)
  assert.deepEqual(page, before)
  assert.match(lines[0], /page buches \(not published\)/)
})

test('a draft waiting in Studio is not published: the published page is corrected by itself, in both languages', async () => {
  const site = thatMorning()
  const page = pageOf(site, 'allergenes')
  const draft = { ...structuredClone(page), _status: 'draft' }
  draft.h1.fr = 'Titre pas encore prêt'
  const waiting = structuredClone(draft)
  const { lines } = await run(site, { [page.id]: draft })
  assert.deepEqual(page, pageOf(seeded(), 'allergenes'))
  assert.deepEqual(draft, waiting)
  assert.match(lines[0], /page allergenes \(its draft in Studio left as it is\)/)
})

test('Yule logs: the shop’s own description stays, a draft is not published, a log taken off the site stays off', async () => {
  const site = thatMorning()
  const [own, drafted, off] = site.products
  own.summary.fr = 'Notre bûche au sapin, à la vanille.'
  off._status = 'draft'
  const hidden = structuredClone(off)
  const draft = { ...structuredClone(drafted), _status: 'draft' }
  draft.title.fr = 'Titre pas encore prêt'
  const waiting = structuredClone(draft)
  const payload = standIn(site, {})
  // The draft belongs to this product only (pages have ids of their own).
  const plainRead = payload.findByID
  payload.findByID = async (q) => (q.collection === 'products' && q.id === drafted.id && q.draft ? view(draft, q.locale) : plainRead(q))
  await up({ payload, req: {} })
  assert.equal(own.summary.fr, 'Notre bûche au sapin, à la vanille.')
  assert.match(own.summary.en, /A Yule log from Pâtisserie Coco Vanille in Granby/)
  assert.deepEqual(drafted, seeded().products[1])
  assert.deepEqual(draft, waiting)
  assert.deepEqual(off, hidden)
  assert.match(payload.lines[0], /product buche-aux-spirales \(its draft in Studio left as it is\)/)
  assert.match(payload.lines[0], /left alone product buche-au-sapin fr, product buche-blanche-striee \(not published\)$/)
})

test('a post edited in Studio keeps that mark and the shop’s words, and only the agency’s sentences change', async () => {
  const site = thatMorning()
  const post = site.posts.find((p) => p.key === 'demi-journee-centre-ville-granby')
  const mark = post.seedHash
  post.sections.fr[1].answer = 'Le défilé était beau.'
  const { lines } = await run(site)
  assert.equal(post.seedHash, mark)
  assert.equal(post.sections.fr[1].answer, 'Le défilé était beau.')
  assert.equal(post.sections.en.length, 5)
  assert.doesNotMatch(JSON.stringify(post.faq), /passe-t-il sur la rue Court|go down rue Court/)
  assert.match(lines[0], /left alone post demi-journee-centre-ville-granby fr \(1\)$/)
})
