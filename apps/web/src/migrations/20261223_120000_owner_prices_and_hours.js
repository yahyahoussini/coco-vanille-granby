// Data only (no schema change): the owner's price list of 2026-12-07 and the hours of the shop's Google listing read on
// 2026-12-23, written into a site that is already live. deploy.sh runs it once, after its database dump; the seed files
// (launch-data.js, content.js) carry the same values for a fresh install. What it changes:
//   1. the classic cakes: four sizes by number of people (32 $, 42 $, 52 $, 63 $), no longer « prix à vérifier »;
//   2. the Paris-Brest: 5,50 $ individual (the estimated « à partager » format goes);
//   3. the pastries and the 48-piece platter of the list that the site does not have yet: created with their price, tax
//      class left to choose in Studio (so they show their price and are bought at the counter until it is set);
//   4. the site answers that repeat these prices;
//   5. the hours: Sunday closes at 16 h, Christmas Day 10 h to 14 h, and every page sentence that still says 17 h on Sunday.
// Each step finds its records by slug or key and leaves alone what it cannot find. down() changes nothing back: the dump
// that deploy.sh takes before migrating is the way back.
import { CAKE_BY_PEOPLE, CLASSIC_CAKES, PASTRIES, PARIS_BREST, FACTS } from '../seed/price-list-2026-12-07.js'
import { HOURS_GOOGLE, SPECIAL_DAYS_GOOGLE, fixSundayDeep } from '../seed/hours-2026-12-23.js'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

export async function up({ payload, req }) {
  const SYS = { overrideAccess: true, depth: 0, req }
  const find = async (collection, where, opts = {}) => (await payload.find({ collection, where, limit: 1, ...SYS, ...opts })).docs[0] || null
  const log = []

  // Variants in French, then the English labels on the same rows.
  const setVariants = async (doc, variants, extra = {}) => {
    const fr = await payload.update({ collection: 'products', id: doc.id, locale: 'fr', data: { ...extra, variants: variants.map(({ en, ...v }) => v), priceEstimated: false, priceOnRequest: false, _status: 'published' }, ...SYS })
    await payload.update({ collection: 'products', id: doc.id, locale: 'en', data: { variants: fr.variants.map((row, i) => ({ ...row, label: variants[i].en })), _status: 'published' }, ...SYS })
  }

  // 1 and 2. Classic cakes, Paris-Brest.
  for (const slug of CLASSIC_CAKES) {
    const doc = await find('products', { slug: { equals: slug } }, { locale: 'fr' })
    if (doc) await setVariants(doc, CAKE_BY_PEOPLE)
    else log.push(`no product ${slug}`)
  }
  const pb = await find('products', { slug: { equals: PARIS_BREST.slug } }, { locale: 'fr' })
  if (pb) await setVariants(pb, PARIS_BREST.variants)

  // 3. Pastries and the platter.
  const category = await find('categories', { productionCategory: { equals: 'patisseries' } })
  for (const p of PASTRIES) {
    const variant = { ...(p.variant || { label: 'À l’unité', en: 'Each', portionsMin: 1, portionsMax: 1 }), priceCents: p.priceCents }
    const found = await find('products', { slug: { equals: p.slug } }, { locale: 'fr' })
    if (found) {
      await setVariants(found, [variant])
      continue
    }
    if (!category) {
      log.push(`no category for ${p.slug}`)
      continue
    }
    const doc = await payload.create({
      collection: 'products',
      locale: 'fr',
      data: { title: p.title, slug: p.slug, summary: p.fr, category: category.id, productionCategory: 'patisseries', variants: [{ label: variant.label, portionsMin: variant.portionsMin, portionsMax: variant.portionsMax, priceCents: variant.priceCents }], taxClass: 'pending', leadTimeHours: 48, availability: 'instock', onlineOrderable: false, priceEstimated: false, priceOnRequest: false, _status: 'published' },
      ...SYS,
    })
    await payload.update({ collection: 'products', id: doc.id, locale: 'en', data: { title: p.en, slug: p.enSlug, summary: p.enText, variants: doc.variants.map((row) => ({ ...row, label: variant.en })), _status: 'published' }, ...SYS })
  }

  // 4. Answers that repeat the prices.
  for (const [key, answer] of Object.entries(FACTS)) {
    const fact = await find('site-facts', { key: { equals: key } })
    if (fact) await payload.update({ collection: 'site-facts', id: fact.id, data: { fr: answer.fr, en: answer.en }, ...SYS })
  }

  // 5. Hours: the week, Christmas Day, and the sentences of the pages.
  const shop = await payload.findGlobal({ slug: 'shop', ...SYS })
  const hours = HOURS_GOOGLE.map((h) => ({ ...((shop.hours || []).find((o) => o.day === h.day) || {}), ...h }))
  const special = [...(shop.specialDays || [])]
  for (const d of SPECIAL_DAYS_GOOGLE) if (!special.some((o) => String(o.date).slice(0, 10) === d.date.slice(0, 10))) special.push({ date: d.date, label: d.label.fr, state: d.state, opens: d.opens, closes: d.closes })
  const saved = await payload.updateGlobal({ slug: 'shop', locale: 'fr', data: { hours, specialDays: special }, ...SYS })
  const en = await payload.findGlobal({ slug: 'shop', locale: 'en', fallbackLocale: false, ...SYS })
  const enDays = (en.specialDays || saved.specialDays || []).map((row) => {
    const d = SPECIAL_DAYS_GOOGLE.find((x) => String(row.date).slice(0, 10) === x.date.slice(0, 10))
    return d && !row.label ? { ...row, label: d.label.en } : row
  })
  await payload.updateGlobal({ slug: 'shop', locale: 'en', data: { specialDays: enDays }, ...SYS })

  const all = await payload.find({ collection: 'pages', limit: 200, pagination: false, ...SYS })
  for (const { id } of all.docs) {
    for (const locale of ['fr', 'en', 'es']) {
      const doc = await payload.findByID({ collection: 'pages', id, locale, fallbackLocale: false, ...SYS })
      const data = {}
      for (const field of ['answer', 'sections', 'faq', 'description', 'h1']) {
        if (doc[field] === undefined) continue
        const fixed = fixSundayDeep(doc[field])
        if (!same(fixed, doc[field])) data[field] = fixed
      }
      if (Object.keys(data).length) await payload.update({ collection: 'pages', id, locale, data: { ...data, _status: 'published' }, ...SYS })
    }
  }
  if (log.length) payload.logger.info(`owner prices: ${log.join('; ')}`)
}

export async function down() {}
