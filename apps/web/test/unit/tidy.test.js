// What the price list and the new hours left behind (seed/tidy-2026-12-23.js): the old answers and the Journal's old hours are
// gone from the seed, and the migration changes only what is still the seed's own words.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OLD_ANSWERS, OUT_OF_SEASON, PAGE_NOTES, POST_NOTE, READ_AGAIN, SENTENCES, fixPageDeep, fixPostDeep, fixPostSource, fixPostText, fixSentences, isOldAnswer } from '../../src/seed/tidy-2026-12-23.js'
import { PROPOSALS } from '../../src/lib/facts-proposals.js'
import { OFFERS } from '../../src/seed/launch-data.js'
import { journalPosts, readJournalFile } from '../../src/seed/journal-data.js'
import { pages } from '../../src/seed/content.js'
import { NEW_PRODUCTS, EXISTING_PRODUCTS } from '../../src/seed/catalogue-data.js'
import { BANNED } from '../../src/lib/copy-rules.js'

test('every old answer has a new one in both languages; the same words with other spaces are still old, a changed one is not', () => {
  for (const [key, old] of Object.entries(OLD_ANSWERS)) {
    for (const locale of ['fr', 'en']) {
      assert.ok(PROPOSALS[key][locale] && PROPOSALS[key][locale] !== old[locale], `${key} ${locale}`)
      assert.equal(isOldAnswer(key, locale, old[locale]), true)
      assert.equal(isOldAnswer(key, locale, old[locale].replace(/ /g, '\u00a0')), true)
      assert.equal(isOldAnswer(key, locale, `${old[locale]} sauf le lundi`), false)
      assert.equal(isOldAnswer(key, locale, PROPOSALS[key][locale]), false)
      for (const [re, why] of BANNED) assert.doesNotMatch(PROPOSALS[key][locale], re, `${key}: ${why}`)
    }
  }
  assert.equal(isOldAnswer('places', 'fr', 'une dizaine'), false)
})

test('the new answers give the catalogue’s own numbers', () => {
  const ten = OFFERS['gateau-theme-plage'].variants.find((v) => v.sizeInches === 10)
  const half = OFFERS['gateau-rectangulaire-aux-fraises'].variants[1]
  const tiers = ['gateau-deux-etages-aux-noeuds-rouges', 'gateau-aux-roses'].flatMap((s) => OFFERS[s].variants)
  assert.match(PROPOSALS['format-20'].fr, new RegExp(`10 po.*${ten.portionsMin} à ${ten.portionsMax} .*demi-plaque.*${half.portionsMin} à ${half.portionsMax} `))
  assert.match(PROPOSALS['format-prix-20'].fr, new RegExp(`${ten.priceCents / 100} \\$.*${half.priceCents / 100} \\$`))
  assert.match(PROPOSALS['format-prix-20'].en, new RegExp(`\\$${ten.priceCents / 100}.*\\$${half.priceCents / 100}`))
  assert.match(PROPOSALS['plus-grand'].fr, new RegExp(`${Math.min(...tiers.map((v) => v.portionsMin))} à ${Math.max(...tiers.map((v) => v.portionsMax))} portions`))
  for (const slug of OUT_OF_SEASON) assert.ok(OFFERS[slug], slug)
})

test('the pages of a fresh install: nothing left to correct, and « Mis à jour » with its note on the pages that changed', () => {
  for (const { key, locales } of pages) {
    for (const locale of ['fr', 'en']) {
      const copy = locales[locale]
      if (!copy) continue
      assert.deepEqual(fixPageDeep(copy, locale), copy, `${key} ${locale}`)
      if (!PAGE_NOTES[key]) continue
      assert.equal(copy.changeNote.replace(/\u00a0/g, ' '), PAGE_NOTES[key][locale], `${key} ${locale}`)
      assert.equal(copy.contentUpdatedAt.slice(0, 10), READ_AGAIN, key)
      assert.ok(copy.changeNote.length <= 160, `${key} ${locale}: ${copy.changeNote.length}`)
    }
  }
  for (const key of Object.keys(PAGE_NOTES)) assert.ok(pages.some((p) => p.key === key), key)
})

test('two sentences a live site never got: the old words only, whatever their spaces, and the seed has the new ones', () => {
  const seed = JSON.stringify([pages, NEW_PRODUCTS, EXISTING_PRODUCTS]).replace(/\\"/g, '"').replace(/[\u00a0\u202f]/g, ' ')
  for (const locale of ['fr', 'en']) {
    for (const [from, to] of SENTENCES[locale]) {
      assert.equal(fixSentences(`Avant. ${from.replace(/ /g, '\u00a0')} Après.`, locale).replace(/\u00a0/g, ' '), `Avant. ${to} Après.`)
      assert.equal(fixSentences(to, locale).replace(/\u00a0/g, ' '), to)
      assert.ok(seed.includes(to), to)
      assert.ok(!seed.includes(from), from)
    }
  }
  assert.equal(fixSentences(undefined, 'fr'), undefined)
})

test('the day the hours were read: beside the Google listing only', () => {
  assert.equal(fixPageDeep('Heures, selon sa fiche Google relevée le 27 octobre 2026 : du mercredi', 'fr'), 'Heures, selon sa fiche Google relevée le 23 décembre 2026 : du mercredi')
  assert.equal(fixPageDeep('Hours, from its Google listing as read on October 27, 2026: Wednesday', 'en'), 'Hours, from its Google listing as read on December 23, 2026: Wednesday')
  assert.equal(fixPageDeep('Trajet relevé le 27 octobre 2026.', 'fr'), 'Trajet relevé le 27 octobre 2026.')
})

test('the Journal: the Sunday hours and the day they were read, nothing else', () => {
  assert.equal(fixPostText('Heures selon la fiche Google, relevées le 27 octobre 2026 : du mercredi au samedi de 8 h 30 à 17 h 30, et le dimanche de 9 h 30 à 17 h; fermé'), 'Heures selon la fiche Google, relevées le 23 décembre 2026 : du mercredi au samedi de 8 h 30 à 17 h 30, et le dimanche de 9 h 30 à 16 h; fermé')
  assert.equal(fixPostText('and Sunday from 9:30 a.m. to 5 p.m. (Google listing, October 27, 2026)'), 'and Sunday from 9:30 a.m. to 4 p.m. (Google listing, December 23, 2026)')
  assert.equal(fixPostText('Page consultée le 27 octobre 2026.'), 'Page consultée le 27 octobre 2026.')
  assert.deepEqual(fixPostDeep([{ id: 'a', body: 'le dimanche de 9 h 30 à 17 h' }, 3, null]), [{ id: 'a', body: 'le dimanche de 9 h 30 à 16 h' }, 3, null])
  const other = { label: 'Office québécois de la langue française', url: 'https://exemple.test/', date: '2026-11-01' }
  assert.equal(fixPostSource(other), other)
  const listing = { label: 'Fiche Google de la Pâtisserie Coco Vanille : heures d’ouverture relevées et transmises par l’Agence', url: 'https://exemple.test/', date: '2026-10-27' }
  assert.deepEqual(fixPostSource(listing), { ...listing, date: READ_AGAIN })
  const phone = { ...other, label: 'Pâtisserie Coco Vanille, bio Facebook', date: '2026-10-27' }
  assert.equal(fixPostSource(phone), phone)
})

test('the file of posts: no old Sunday hours, and a corrected post says when and what', () => {
  const posts = journalPosts()
  assert.deepEqual(fixPostDeep(posts), posts)
  const corrected = readJournalFile().filter((p) => p.updatedAt)
  assert.equal(corrected.length, 5)
  for (const p of corrected) {
    assert.equal(p.updatedAt, READ_AGAIN, p.key)
    assert.ok(p.sources.some((s) => s.date === READ_AGAIN), p.key)
    assert.deepEqual([p.fr.changeNote, p.en.changeNote], [POST_NOTE.fr, POST_NOTE.en], p.key)
  }
})
