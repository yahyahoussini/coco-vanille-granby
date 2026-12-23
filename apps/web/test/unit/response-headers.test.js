// next.config.mjs, headers(): what each page is served with, once withPayload has added its own rules.
import test from 'node:test'
import assert from 'node:assert/strict'
import config from '../../next.config.mjs'

const rules = await config.headers()
const keys = (source) => rules.filter((rule) => rule.source === source).flatMap((rule) => rule.headers.map((h) => h.key)).sort()

// Critical-CH makes Chrome and Edge load the first page twice: a visitor must never receive it.
test('Payload’s question about the colour scheme is asked under /admin only', () => {
  const asked = rules.filter((rule) => rule.headers.some((h) => /-CH$/.test(h.key) || h.value.includes('Sec-CH-')))
  assert.deepEqual(asked.map((rule) => rule.source), ['/admin/:path*'])
  assert.deepEqual(keys('/admin/:path*'), ['Accept-CH', 'Critical-CH', 'Vary'])
})

test('every page keeps its security headers, and the checkout its Content-Security-Policy', () => {
  assert.deepEqual(keys('/:path*'), ['Permissions-Policy', 'Referrer-Policy', 'X-Content-Type-Options'])
  for (const path of ['/commander/paiement/', '/en/order/checkout/', '/es/pedidos/pago/']) assert.deepEqual(keys(path), ['Content-Security-Policy'], path)
})
