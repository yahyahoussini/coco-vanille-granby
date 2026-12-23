// Background worker process (APP_ROLE=worker): `npm run worker`. Every 5 s: due messages, expired holds and
// quotes, orders not picked up after closing. Once a minute: Journal posts due today, and the public pages when their dated
// words have just changed (midnight, the opening, the hour limit for the next day). Once a night (first tick after 3 h,
// Granby time): retention, and yesterday's display case.
// WORKER_ONCE=1 runs every job once (nightly included) and exits: used by the e2e test and by cron checks.
import { getPayload } from 'payload'
import config from '../payload.config.js'
import { localParts } from '../lib/studio/time.js'
import { senders as makeSenders } from '../lib/messaging/senders.js'
import { tick } from './tasks.js'

const EVERY_MS = Number(process.env.WORKER_INTERVAL_MS) || 5000
const once = process.env.WORKER_ONCE === '1' || process.argv.includes('--once')

const payload = await getPayload({ config })
const senders = makeSenders()
let lastNightly = null
let lastMinutely = 0
let starting = true
let running = false
let stopping = false

async function run() {
  if (running) return
  running = true
  try {
    const now = new Date()
    const here = localParts(now)
    const nightly = once || (lastNightly !== here.iso && here.hh >= 3)
    // Journal posts due today (6 h) and dated pages: looked at once a minute at most.
    const minutely = once || now.getTime() - lastMinutely >= 60_000
    const summary = await tick(payload, { now, senders, nightly, minutely, starting })
    starting = false
    if (nightly) lastNightly = here.iso
    if (minutely) lastMinutely = now.getTime()
    if (once || Object.values(summary).some((n) => n > 0)) payload.logger.info({ worker: summary }, 'worker tick')
    if (once) console.log(`[worker] ${JSON.stringify(summary)}`)
  } catch (e) {
    payload.logger.error({ err: e }, 'worker tick failed')
  } finally {
    running = false
  }
}

if (once) {
  await run()
  process.exit(0)
}

payload.logger.info(`Coco Vanille worker started (every ${EVERY_MS / 1000} s, SMS: ${senders.sms.name}, email: ${senders.email.name}).`)
await run()
const timer = setInterval(() => {
  if (!stopping) run()
}, EVERY_MS)

const stop = () => {
  stopping = true
  clearInterval(timer)
  const wait = setInterval(() => {
    if (!running) {
      clearInterval(wait)
      process.exit(0)
    }
  }, 100)
}
process.on('SIGTERM', stop)
process.on('SIGINT', stop)
// `payload run` ends the process as soon as this module has finished loading: the worker lives until stop().
await new Promise(() => {})
