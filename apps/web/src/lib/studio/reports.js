// rank-first report files for Agence (16 §4.7): read-only, from REPORTS_DIR (default <repo>/reports).
// gates.json: [{ layer, name, status: 'pass'|'fail', lastRun, evidence, owner }]
// scoreboard.json: [{ week: 'YYYY-MM-DD', seo, aeo, geo }]
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { liveChannels } from '../messaging/senders.js'
import { vapidKeys } from './push.js'
import { plural } from './format.js'

// turbopackIgnore: read at run time, never traced into the build output.
export const reportsDir = () => resolve(/* turbopackIgnore: true */ process.env.REPORTS_DIR || join(/* turbopackIgnore: true */ process.cwd(), '..', '..', 'reports'))

export async function readReport(name) {
  try {
    const data = JSON.parse(await readFile(/* turbopackIgnore: true */ join(/* turbopackIgnore: true */ reportsDir(), name), 'utf8'))
    return Array.isArray(data) ? data : null
  } catch {
    return null
  }
}

// What is wired (never the secrets themselves). stripe: connected in Studio › Plus › Paiement. devices: how many phones and
// tablets take the alerts; their key comes from PAYLOAD_SECRET (push.js), not from a setting of its own.
export function integrations(env = process.env, { stripe = false, devices = 0 } = {}) {
  const live = liveChannels(env)
  const twilio = Boolean(env.TWILIO_ACCOUNT_SID && (env.TWILIO_FROM || env.TWILIO_MESSAGING_SERVICE_SID))
  const keys = vapidKeys(env)
  return [
    { key: 'stripe', label: 'Stripe (paiements)', ok: Boolean(stripe || env.STRIPE_SECRET_KEY), note: stripe ? 'connecté dans Plus › Paiement' : env.STRIPE_SECRET_KEY ? 'clé présente' : 'pas connecté : paiement à la cueillette' },
    { key: 'sms', label: 'Twilio (textos)', ok: live.sms && twilio, note: !live.sms ? 'journal seulement (aucun texto réel)' : twilio ? 'compte relié' : 'compte incomplet' },
    { key: 'email', label: 'Amazon SES (courriels)', ok: live.email, note: live.email ? 'SES' : 'journal seulement (aucun courriel réel)' },
    { key: 'gbp', label: 'Google Business Profile', ok: false, note: 'API pas encore approuvée : avis et heures à la main (12 D4)' },
    { key: 'ga4', label: 'GA4', ok: false, note: 'pas encore relié' },
    { key: 'push', label: 'Alertes (Web Push)', ok: Boolean(keys) && devices > 0, note: !keys ? 'clé du serveur absente' : devices ? plural(devices, 'appareil abonné', 'appareils abonnés') : 'aucun appareil abonné : Plus › Réglages › Alertes de commandes' },
  ]
}
