// Demo data stays recognisable as demo (src/seed/demo-data.js): every demo price is labelled « (démo) » / « (demo) ».
import test from 'node:test'
import assert from 'node:assert/strict'
import { PRODUCTS, DEMO, DEMO_EN } from '../../src/seed/demo-data.js'

test('every demo price says « démo » in both languages', () => {
  for (const [slug, facts] of Object.entries(PRODUCTS)) {
    for (const v of facts.variants) {
      assert.ok(v.fr.includes(DEMO), `${slug}: ${v.fr}`)
      assert.ok(v.en.includes(DEMO_EN), `${slug}: ${v.en}`)
    }
  }
})
