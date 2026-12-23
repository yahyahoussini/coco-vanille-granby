// English pages keep no French from a field that has one value for every language.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { signature, t } from '../../src/lib/i18n.js'
import { PHOTOS } from '../../src/lib/photos.js'

test('the team signs in the page’s language; a name shows as written', () => {
  const stored = 'L’équipe Coco Vanille' // the default of collections/Content.js
  assert.equal(`${t('en').by} ${signature(stored, 'en')}`, 'By the Coco Vanille team')
  assert.equal(`${t('fr').by} ${signature(stored, 'fr')}`, 'Par l’équipe Coco Vanille')
  for (const empty of [null, undefined, '']) assert.equal(signature(empty, 'en'), 'the Coco Vanille team')
  for (const locale of ['fr', 'en', 'es']) assert.equal(signature('Une personne', locale), 'Une personne')
})

test('the map credit has its words in English', () => {
  const { credit, creditIn } = PHOTOS['carte-granby']
  const said = { ...credit, ...creditIn.en }
  assert.equal(`Map: ${said.author} · ${said.license}`, 'Map: OpenStreetMap contributors · ODbL and CC BY-SA 2.0')
  assert.equal(said.profile, credit.profile)
})
