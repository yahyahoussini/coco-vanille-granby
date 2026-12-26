import { BOX_COOKIE, decodeBox, encodeBox, applyBoxAction } from '@/lib/ordering/box'
import { boxPath, checkoutPath, Q } from '@/lib/ordering/paths'
import { readCookie, setCookie, clearCookie, seeOther } from '@/lib/ordering/cookies'

// POST /svc/boite/: « Ma boîte » edits (add, set a quantity, save the messages, remove, clear) from plain forms, and
// « Continuer »: it keeps the cake messages typed but not saved, then opens the checkout for the day and time chosen.
// The box is its token (products, sizes, quantities, messages); the cookie keeps it for 30 days.
export const dynamic = 'force-dynamic'

export async function POST(request) {
  let form
  try {
    form = await request.formData()
  } catch {
    return seeOther(boxPath('fr'))
  }
  const get = (k) => (typeof form.get(k) === 'string' ? form.get(k) : '')
  const locale = ['fr', 'en', 'es'].includes(get('locale')) ? get('locale') : 'fr'
  const mine = readCookie(request, BOX_COOKIE)
  const current = get('token') || mine
  const onward = get('action') === 'continuer'
  // Messages and quantities typed on the page come along with any edit of the box, by the lines the customer sees.
  const typed = (name) => Object.fromEntries([...form.keys()].filter((k) => new RegExp(`^${name}-\\d+$`).test(k)).map((k) => [k.slice(name.length + 1), get(k)]))
  const items = applyBoxAction(decodeBox(current), {
    type: get('action'),
    messages: typed('message'),
    quantities: typed('qty'),
    productId: get('productId'),
    variantIndex: get('variantIndex'),
    qty: get('qty'),
    line: get('line'),
    message: form.has('message') ? get('message') : undefined,
  })
  const token = encodeBox(items)
  if (!token) return seeOther(boxPath(locale), [clearCookie(BOX_COOKIE)])
  const when = new URLSearchParams()
  if (/^\d{4}-\d{2}-\d{2}$/.test(get(Q.day))) when.set(Q.day, get(Q.day))
  if (/^\d{2}:\d{2}$/.test(get(Q.window))) when.set(Q.window, get(Q.window))
  // Going on with a box opened from someone's link leaves the visitor's own box as it is.
  const keep = onward && mine && mine !== current ? [] : [setCookie(BOX_COOKIE, token)]
  if (onward && when.has(Q.day) && when.has(Q.window)) return seeOther(`${checkoutPath(locale)}?boite=${token}&${when}`, keep)
  return seeOther(`${boxPath(locale, token)}${when.size ? `?${when}` : ''}`, keep)
}
