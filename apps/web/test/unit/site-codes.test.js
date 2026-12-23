// The codes that prove the site to Google, Pinterest, Meta and Bing (lib/site-codes.js): what a person pastes, whole tag or
// code alone, and what goes on the pages.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SITE_CODES, readSiteCode, siteCodeTags } from '../../src/lib/site-codes.js'
import { PINTEREST_CODE } from '../../src/seed/tidy-2026-12-23.js'

const CODES = {
  google: 'AbC_dEf-0123456789abcdefghijklmnopqrstuvwxy',
  pinterest: '0123456789abcdef0123456789abcdef',
  meta: 'abcdefghij0123456789klmnopqrst',
  bing: '0123456789ABCDEF0123456789ABCDEF',
}

test('every service: the tag as it gives it, the code alone, extra spaces', () => {
  for (const { key, meta } of SITE_CODES) {
    const code = CODES[key]
    for (const pasted of [`<meta name="${meta}" content="${code}" />`, `<meta name="${meta}" content="${code}"/>`, `<META content='${code}' name='${meta}'>`, `  ${code}\n`, `<meta name=“${meta}” content=“${code}”>`]) assert.deepEqual(readSiteCode(key, pasted), { code }, pasted)
  }
})

test('an empty box takes the code off the site', () => {
  for (const nothing of ['', '   ', null, undefined]) assert.deepEqual(readSiteCode('pinterest', nothing), { code: null })
})

test('the DNS line, another service’s tag and anything else are refused with the reason', () => {
  assert.equal(readSiteCode('google', `google-site-verification=${CODES.google}`).error, 'dns')
  assert.equal(readSiteCode('meta', 'facebook-domain-verification=abc123def456').error, 'dns')
  assert.deepEqual(readSiteCode('google', `<meta name="p:domain_verify" content="${CODES.pinterest}">`), { error: 'other', label: 'Pinterest' })
  for (const junk of ['bonjour', 'https://cocovanille.ca/', '<meta name="description" content="Pâtisserie">', '<script>alert(1)</script>', '"><script>alert(1)</script>', '<meta name="p:domain_verify" content="">']) assert.equal(readSiteCode('pinterest', junk).error, 'format', junk)
})

test('on the pages: one tag for each code set, never anything that is not a code', () => {
  assert.deepEqual(siteCodeTags({ pinterest: CODES.pinterest, google: null }), [{ name: 'p:domain_verify', content: CODES.pinterest }])
  assert.deepEqual(siteCodeTags({ google: '"><script>', bing: '' }), [])
  assert.deepEqual(siteCodeTags(null), [])
  assert.equal(siteCodeTags(CODES).length, 4)
})

test('the code Pinterest gave for the shop is one the site accepts', () => {
  assert.deepEqual(readSiteCode('pinterest', `<meta name="p:domain_verify" content="${PINTEREST_CODE}"/>`), { code: PINTEREST_CODE })
})
