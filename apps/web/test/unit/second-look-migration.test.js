// The data migration of 2026-12-25 (src/migrations/20261225_200000_words_after_the_second_look.js) on a stand-in for Payload: a
// live site with the old words ends with the seed's own words; a second run writes nothing; the shop's own words stay.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ANSWERS, PAGES, POSTS, HEART, HEART_SIZE, up } from '../../src/migrations/20261225_200000_words_after_the_second_look.js'
import { PROPOSALS } from '../../src/lib/facts-proposals.js'
import { frTypo, frenchCopy } from '../../src/lib/typo.js'
import { journalPosts, seedHash } from '../../src/seed/journal-data.js'
import { pages } from '../../src/seed/content.js'

const LOCALES = ['fr', 'en']
const each = (value, fix) => (typeof value === 'string' ? fix(value) : Array.isArray(value) ? value.map((v) => each(v, fix)) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, each(v, fix)])) : value)
const back = (value, pairs, typeset) => each(value, (text) => pairs.reduce((out, [from, to]) => out.replaceAll(typeset(to), typeset(from)), text))
const set = (locale, french) => (locale === 'fr' ? french : (s) => s)

// Each document as { shared, fr, en }: what Payload gives for one language is the two merged.
const seeded = () => ({
  'site-facts': Object.keys(ANSWERS).map((key, i) => ({ id: i + 1, shared: { key, ...PROPOSALS[key], proposed: true, verifiedAt: null } })),
  pages: Object.keys(PAGES).map((key, i) => ({ id: i + 1, shared: { key, _status: 'published' }, ...structuredClone(pages.find((p) => p.key === key).locales) })),
  posts: Object.keys(POSTS).map((key, i) => { const p = journalPosts().find((x) => x.key === key); return { id: i + 1, shared: structuredClone({ key, category: p.category, publishedAt: p.publishedAt, photo: p.photo, related: p.related, sources: p.sources, seedHash: seedHash(p) }), fr: structuredClone(p.fr), en: structuredClone(p.en) } }),
  products: [{ id: 1, shared: { slug: HEART, _status: 'published' }, fr: { variants: [{ id: 'v', label: HEART_SIZE.fr[1], sizeInches: null, priceCents: 7000 }] }, en: { variants: [{ id: 'v', label: HEART_SIZE.en[1], sizeInches: null, priceCents: 7000 }] } }],
})
const before = () => {
  const site = seeded()
  for (const { shared } of site['site-facts']) for (const locale of LOCALES) shared[locale] = ANSWERS[shared.key][locale][0]
  for (const page of site.pages) for (const locale of LOCALES) page[locale] = back(page[locale], PAGES[page.shared.key][locale], set(locale, frTypo))
  for (const post of site.posts) {
    const words = POSTS[post.shared.key]
    for (const locale of LOCALES) post[locale] = back(post[locale], words[locale], set(locale, frenchCopy))
    post.shared.sources = post.shared.sources.map((s) => { const swap = (words.sources || []).find(([, to]) => to.label === s.label); return swap ? { ...s, label: swap[0] } : s })
    post.shared.seedHash = seedHash({ ...post.shared, ...post.fr, fr: post.fr, en: post.en })
  }
  for (const locale of LOCALES) site.products[0][locale].variants[0].label = HEART_SIZE[locale][0]
  return site
}
const run = async (site, { draft = false } = {}) => {
  const lines = []
  let writes = 0
  const view = (d, locale) => structuredClone({ id: d.id, ...d.shared, ...d[locale] })
  const payload = {
    logger: { info: (line) => lines.push(line) },
    find: async ({ collection, where }) => { const [[field, { in: values }]] = Object.entries(where); return { docs: (site[collection] || []).map((d) => view(d, 'fr')).filter((d) => values.includes(d[field])) } },
    findByID: async ({ collection, id, locale, draft: newest }) => ({ ...view(site[collection].find((d) => d.id === id), locale), ...(draft && newest ? { _status: 'draft' } : {}) }),
    update: async ({ collection, id, locale, data }) => {
      writes += 1
      const doc = site[collection].find((d) => d.id === id)
      for (const [k, v] of Object.entries(data)) (locale && k in (doc[locale] || {}) ? doc[locale] : doc.shared)[k] = v
    },
    db: { findOne: async () => ({}), updateOne: async () => { writes += 1 } },
  }
  await up({ payload, req: {} })
  return { lines, writes }
}

test('a live site gets the words of a fresh install, in both languages', async () => {
  const site = before()
  assert.notDeepEqual(site, seeded())
  const { lines } = await run(site)
  const fresh = seeded()
  // The size of the heart cake is written with each language: compare its names, then the rest.
  for (const locale of LOCALES) assert.equal(site.products[0][locale].variants[0].label, HEART_SIZE[locale][1])
  for (const collection of ['site-facts', 'pages', 'posts']) assert.deepEqual(site[collection], fresh[collection], collection)
  assert.match(lines[0], /changed answer marocain, .*post vol-au-vent-histoire; left alone nothing$/)
})

test('a second run, a fresh install and an empty database: nothing written, nothing logged', async () => {
  const site = before()
  await run(site)
  for (const again of [site, seeded(), {}]) assert.deepEqual(await run(again), { lines: [], writes: 0 })
})

test('an answer the shop has checked stays, and so does a heart cake with a draft waiting in Studio', async () => {
  const site = before()
  Object.assign(site['site-facts'][0].shared, { proposed: false, verifiedAt: '2026-12-24T12:00:00.000Z' })
  await run(site, { draft: true })
  assert.equal(site['site-facts'][0].shared.fr, ANSWERS.marocain.fr[0])
  assert.equal(site.products[0].fr.variants[0].label, HEART_SIZE.fr[0])
})
