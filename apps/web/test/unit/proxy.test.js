// src/proxy.js: host routing per process role (web, studio, all). The role is read when the module loads,
// so each role gets its own copy of the module (a query string makes a new ESM instance).
import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import { register, createRequire } from 'node:module'

// next has no "exports" map: plain Node ESM needs 'next/server.js'. Next resolves 'next/server' itself.
register(`data:text/javascript,${encodeURIComponent("export async function resolve(s, c, n) { return n(s === 'next/server' ? 'next/server.js' : s, c) }")}`, import.meta.url)
const { NextRequest } = createRequire(import.meta.url)('next/server')

async function proxyFor(role) {
  const before = process.env.APP_ROLE
  process.env.APP_ROLE = role
  try {
    return (await import(`../../src/proxy.js?role=${role}`)).proxy
  } finally {
    if (before === undefined) delete process.env.APP_ROLE
    else process.env.APP_ROLE = before
  }
}

const call = (proxy, host, path) => proxy(new NextRequest(`http://${host}${path}`, { headers: { host } }))
const rewrite = (res) => res.headers.get('x-middleware-rewrite')
const passes = (res) => res.headers.get('x-middleware-next') === '1'

describe('/svc/health/ answers on every host and role (17 §12.2)', () => {
  for (const role of ['web', 'studio', 'all']) {
    for (const host of ['cocovanille.ca', 'admin.cocovanille.ca', '127.0.0.1:3000']) {
      test(`${role} · ${host}`, async () => {
        const proxy = await proxyFor(role)
        for (const path of ['/svc/health/', '/svc/health']) {
          const res = call(proxy, host, path)
          assert.ok(passes(res), `${path} goes to the route itself`)
          assert.equal(rewrite(res), null)
          assert.notEqual(res.status, 404)
        }
      })
    }
  }

  test('on the admin host it keeps the noindex and no-store headers', async () => {
    const res = call(await proxyFor('studio'), 'admin.cocovanille.ca', '/svc/health/')
    assert.match(res.headers.get('x-robots-tag'), /noindex/)
    assert.match(res.headers.get('cache-control'), /no-store/)
  })
})

describe('host and role isolation', () => {
  test('a web process sends the admin host to 404', async () => {
    const res = call(await proxyFor('web'), 'admin.cocovanille.ca', '/')
    assert.equal(res.status, 404)
    assert.match(rewrite(res), /\/page-introuvable\/?$/)
  })

  test('a studio process sends the public host to 404', async () => {
    const res = call(await proxyFor('studio'), 'cocovanille.ca', '/carte/')
    assert.equal(res.status, 404)
  })

  test('the admin host rewrites screens into the Studio tree, but not /admin or /api', async () => {
    const proxy = await proxyFor('all')
    assert.match(rewrite(call(proxy, 'admin.cocovanille.ca', '/commandes/')), /\/studio\/commandes\/?$/)
    assert.match(rewrite(call(proxy, 'admin.cocovanille.ca', '/svc/evenements/')), /\/studio\/svc\/evenements\/?$/)
    assert.ok(passes(call(proxy, 'admin.cocovanille.ca', '/api/users/me')))
  })

  test('the admin host serves the site’s pictures (Journal « Aperçu »), never a customer’s request photo', async () => {
    const proxy = await proxyFor('studio')
    for (const path of ['/photos/cafe-800.webp', '/media/x.webp']) {
      const res = call(proxy, 'admin.cocovanille.ca', path)
      assert.ok(passes(res), path)
      assert.match(res.headers.get('x-robots-tag'), /noindex/)
    }
    const closed = call(proxy, 'admin.cocovanille.ca', '/media/demandes/demande-1.jpg')
    assert.equal(passes(closed), false)
    assert.match(rewrite(closed), /\/studio\/media\/demandes\/demande-1\.jpg$/)
  })

  test('/admin/forgot answers 404 while no email leaves, and works again with an email service', async () => {
    const proxy = await proxyFor('studio')
    const keys = ['EMAIL_PROVIDER', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY']
    const before = Object.fromEntries(keys.map((k) => [k, process.env[k]]))
    try {
      process.env.EMAIL_PROVIDER = 'log'
      for (const path of ['/admin/forgot', '/admin/forgot/']) {
        const res = call(proxy, 'admin.cocovanille.ca', path)
        assert.equal(res.status, 404, path)
        assert.match(await res.text(), /appelez l’agence/)
      }
      assert.ok(passes(call(proxy, 'admin.cocovanille.ca', '/admin/login')))
      Object.assign(process.env, { EMAIL_PROVIDER: 'ses', AWS_ACCESS_KEY_ID: 'test', AWS_SECRET_ACCESS_KEY: 'test' })
      assert.ok(passes(call(proxy, 'admin.cocovanille.ca', '/admin/forgot')))
    } finally {
      for (const k of keys) {
        if (before[k] === undefined) delete process.env[k]
        else process.env[k] = before[k]
      }
    }
  })

  test('unknown public URLs get the 404 page of their language, with status 404', async () => {
    const proxy = await proxyFor('all')
    const cases = [
      ['/gate-introuvable-1/', /\/page-introuvable\/?$/],
      ['/gateaux/a/b/', /\/page-introuvable\/?$/],
      ['/en/nope/', /\/en\/page-not-found\/?$/],
      ['/es/pasteles/', /\/page-introuvable\/?$/], // Spanish off: French 404
      ['/page-introuvable/', /\/page-introuvable\/?$/], // never a 200 at its own URL
    ]
    for (const [path, target] of cases) {
      const res = call(proxy, 'cocovanille.ca', path)
      assert.equal(res.status, 404, path)
      assert.match(rewrite(res), target, path)
    }
    for (const path of ['/', '/carte/', '/en/menu/', '/gateaux/gateau-aux-framboises/', '/en/cakes/raspberry-cake/', '/boite/abc_DEF-123/', '/commander/merci/', '/avis/', '/svc/commande/', '/og/carte.png', '/media/x.avif', '/sitemap.xml']) {
      const res = call(proxy, 'cocovanille.ca', path)
      assert.ok(passes(res), path)
    }
  })

  test('the public host: private paths 404, trailing slash enforced', async () => {
    const proxy = await proxyFor('all')
    for (const path of ['/admin', '/api/users', '/studio/']) assert.equal(call(proxy, 'cocovanille.ca', path).status, 404, path)
    const res = call(proxy, 'cocovanille.ca', '/carte')
    assert.equal(res.status, 301)
    assert.equal(res.headers.get('location'), 'http://cocovanille.ca/carte/')
  })
})
