// The scripts that ship a new version (infra/scripts): a forgotten option or a second run never undoes what the live
// server has, and a version whose boxes do not open is never put online. Nothing here touches a server: throwaway folders.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { decodeBox } from '../../src/lib/ordering/box.js'
import { isKnownPublicPath } from '../../src/lib/public-paths.js'

const slashes = (path) => path.replaceAll('\\', '/')
const scripts = slashes(resolve(dirname(fileURLToPath(import.meta.url)), '../../../../infra/scripts'))
const bash = (args, env = {}) => execFileSync('bash', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GUARD: '', PORT_BASE: '', ...env } })

test('make-env.sh: a new file starts safe, and the next update keeps what a person set in it', () => {
  const root = slashes(mkdtempSync(join(tmpdir(), 'coco-env-')))
  const file = join(root, 'production', '.env')
  const run = (...options) => bash([`${scripts}/make-env.sh`, 'production', '--public-host', 'site.example.test', '--admin-host', 'admin.example.test', ...options], { COCO_ROOT: root })
  const value = (key) => readFileSync(file, 'utf8').match(new RegExp(`^${key}=(.*)$`, 'm'))?.[1]
  const change = (values) => writeFileSync(file, Object.entries(values).reduce((text, [k, v]) => text.replace(new RegExp(`^${k}=.*$`, 'm'), `${k}=${v}`), readFileSync(file, 'utf8')))

  run()
  // .env.example names Twilio, SES and the registry's image: without their keys, nothing would work.
  const start = { IMAGE: 'coco-vanille-web', MEDIA_DIR: `${root}/production/media`, PUBLISH_GUARD: 'strict', PAYMENT_PROVIDER: 'counter', PAYMENT_MOCK: 'off', EMAIL_PROVIDER: 'log', SMS_PROVIDER: 'log' }
  for (const [k, v] of Object.entries(start)) assert.equal(value(k), v, k)
  assert.equal(value('PUBLIC_HOSTS'), 'site.example.test,www.site.example.test')
  const secrets = ['POSTGRES_PASSWORD', 'PAYLOAD_SECRET', 'REVALIDATE_SECRET', 'NEXT_SERVER_ACTIONS_ENCRYPTION_KEY'].map(value)
  assert.ok(secrets.every((s) => s.length >= 40))

  const chosen = { IMAGE: 'registry.example.test/coco', MEDIA_DIR: '/mnt/photos', PUBLISH_GUARD: 'show', PAYMENT_PROVIDER: 'stripe', EMAIL_PROVIDER: 'ses', SMS_PROVIDER: 'twilio', ADMIN_HOSTS: 'admin.example.test,studio.example.test', STUDIO_GREEN_PORT: '3999' }
  change({ ...chosen, SEED_DEMO: 'true' })
  run()
  for (const [k, v] of Object.entries(chosen)) assert.equal(value(k), v, `${k} is kept`)
  assert.deepEqual(['POSTGRES_PASSWORD', 'PAYLOAD_SECRET', 'REVALIDATE_SECRET', 'NEXT_SERVER_ACTIONS_ENCRYPTION_KEY'].map(value), secrets)
  assert.equal(value('SEED_DEMO'), 'false', 'never invented data on a server')

  // Empty with its keys in the file = automatic (.env.example): not « log ». An option given always wins.
  change({ SMS_PROVIDER: '', TWILIO_ACCOUNT_SID: 'ACtest', ADMIN_HOSTS: 'old.example.test' })
  run('--guard', 'strict')
  assert.deepEqual([value('SMS_PROVIDER'), value('PUBLISH_GUARD'), value('ADMIN_HOSTS')], ['', 'strict', 'admin.example.test'])
})

test('panel-install.sh: without GUARD, the server keeps its own value; strict when it has none', () => {
  const source = readFileSync(join(scripts, 'panel-install.sh'), 'utf8')
  // The lines that choose the options, run on their own: the script itself installs a server.
  const lines = source.slice(source.indexOf('env_file='), source.indexOf('user="${DEPLOY_USER'))
  assert.match(lines, /^env_file=\/opt\/coco\/production\/\.env$/m)
  const root = slashes(mkdtempSync(join(tmpdir(), 'coco-panel-')))
  const choose = (file, env) => {
    mkdirSync(join(root, 'env'), { recursive: true })
    const path = `${root}/env/${file === null ? 'missing' : 'present'}`
    if (file !== null) writeFileSync(path, file)
    return bash(['-c', `set -euo pipefail\n${lines.replace('/opt/coco/production/.env', path)}\nprintf '%s %s' "$guard" "$port_base"`], env)
  }
  assert.equal(choose(null), 'strict 3000', 'a new server')
  assert.equal(choose('APP_ENV=production\n'), 'strict 3000')
  assert.equal(choose('PUBLISH_GUARD=strict\nWEB_BLUE_PORT=4301\n'), 'strict 4300')
  assert.equal(choose('PUBLISH_GUARD=show\n'), 'show 3000', 'a temporary address stays hidden')
  assert.equal(choose('PUBLISH_GUARD=strict\n', { GUARD: 'show', PORT_BASE: '4300' }), 'show 4300', 'asked for: done')
  assert.throws(() => choose('PUBLISH_GUARD=strict\n', { GUARD: 'shwo' }), /strict or show/)
  // The commands people copy.
  for (const text of [source, readFileSync(join(scripts, '../README.md'), 'utf8')]) {
    const commands = text.split('\n').filter((l) => /nohup bash \/root\/panel-install\.sh/.test(l))
    assert.ok(commands.length && commands.every((l) => l.includes('GUARD=strict nohup')))
  }
})

// 2026-12-23: a box of 4 products answered 404 because the site refused codes over 64 characters.
test('deploy.sh opens a box with a long code before it switches: a code this app reads and serves', () => {
  const source = readFileSync(join(scripts, 'deploy.sh'), 'utf8')
  const code = bash(['-c', `${source.match(/^box_code=.*$/m)[0]}\nprintf '%s' "$box_code"`])
  assert.ok(code.length > 180 && code.length < 260, `${code.length} characters`)
  for (const kind of [/[a-z]/, /[A-Z]/, /\d/, /-/, /_/]) assert.match(code, kind)
  assert.equal(decodeBox(code).length, 7)
  for (const box of ['/boite/', '/en/box/']) assert.ok(isKnownPublicPath(`${box}${code}/`), box)
  assert.match(source, /for path in "\$box" "\$\{box\}\$\{box_code\}\/"; do/)
})
