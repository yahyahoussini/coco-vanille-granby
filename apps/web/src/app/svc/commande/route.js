import { after } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { createOrder } from '@/lib/ordering/create-order'
import { BOX_COOKIE, decodeBox } from '@/lib/ordering/box'
import { checkoutPath, thanksPath, Q } from '@/lib/ordering/paths'
import { inAppBrowser } from '@/lib/ordering/iab'
import { readCookie, setCookie, clearCookie, draftValue, checkoutKey, seeOther } from '@/lib/ordering/cookies'
import { allow, clientIp } from '@/lib/ordering/rate-limit'
import { termsVersionOf } from '@/lib/payments/consent'

// POST /svc/commande/: « Confirmer et payer » or « Réserver » on the review step. Creates the order: with a payment, a
// 10-minute hold on its window and capacity, then 303 to the payment page; a reservation is confirmed at once, then 303 to
// its confirmation, and the box is emptied. Errors → back to the review step with a draft cookie (the allergy note is never
// kept in it: `a` only says there was one, so the page asks for it again).
export const dynamic = 'force-dynamic'

const DRAFT = 'cv_caisse'
const KEEP = ['firstName', 'lastName', 'email', 'phone', 'marketing', 'birthdayReminder', 'reviewRequest', 'paiement']

export async function POST(request) {
  let form
  try {
    form = await request.formData()
  } catch {
    return seeOther(checkoutPath('fr'))
  }
  const get = (k) => (typeof form.get(k) === 'string' ? form.get(k).trim() : '')
  const checked = (k) => ['on', '1', 'true'].includes(get(k))
  const locale = ['fr', 'en', 'es'].includes(get('locale')) ? get('locale') : 'fr'
  const box = get('boite')
  const day = get('jour')
  const start = get('plage')
  const backTo = `${checkoutPath(locale)}?boite=${encodeURIComponent(box)}&${Q.day}=${encodeURIComponent(day)}&${Q.window}=${encodeURIComponent(start)}#erreurs`
  const values = Object.fromEntries(KEEP.map((k) => [k, get(k)]))
  const back = (errors) => seeOther(backTo, [setCookie(DRAFT, draftValue({ k: checkoutKey(box, day, start), v: values, e: errors, a: Boolean(get('allergyNote')) }), { maxAge: 600 })])

  if (!allow(`commande:${clientIp(request)}`, { max: 20 })) return back([{ code: 'rate_limited' }])
  const payload = await getPayload({ config })
  const alerts = []
  const result = await createOrder(payload, {
    source: 'web',
    locale,
    items: decodeBox(box),
    pickup: { date: day, windowStart: start },
    customer: { firstName: get('firstName'), lastName: get('lastName'), email: get('email'), phone: get('phone'), language: locale },
    payment: { method: ['comptoir', 'en-ligne'].includes(get('paiement')) ? get('paiement') : null },
    consent: {
      terms: checked('terms'),
      frenchFirst: checked('frenchFirst'),
      termsVersion: await termsVersionOf(payload),
      marketing: checked('marketing'),
      birthdayReminder: checked('birthdayReminder'),
      reviewRequest: checked('reviewRequest'),
      textVersion: 'consentements-2026-10-26',
    },
    allergyNote: get('allergyNote'),
    boxToken: box,
    attribution: { language: locale, inAppBrowser: inAppBrowser(request.headers.get('user-agent') || '') },
    later: (send) => alerts.push(send),
  })
  for (const send of alerts) after(send)
  if (result.errors.length) return back(result.errors.map(({ code, field, alternatives, nextDay }) => ({ code, field, alternatives, nextDay })))
  const booked = result.order.status !== 'pending_payment'
  const again = booked && result.again ? `&${Q.again}=1` : ''
  return seeOther(`${booked ? thanksPath(locale) : checkoutPath(locale)}?${Q.order}=${result.order.accessToken}${again}`, [clearCookie(DRAFT), ...(booked && readCookie(request, BOX_COOKIE) === box ? [clearCookie(BOX_COOKIE)] : [])])
}
