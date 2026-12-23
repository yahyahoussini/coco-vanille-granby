// « Écrivez-nous » (research/sessions/04 #10): what a visitor may send, the cookie secret, the facts the widget
// shows, the instant answers, the status line, the texto/courriel copy and the 90-day retention.
import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import { readVisitorPost, parseContact, cleanText, cleanPath, mergeProfile, sameSite, LIMITS } from '../../src/lib/chat/validate.js'
import { newVisitorSecret, verifySecret, hashSecret, cookieValue, parseCookieValue, readCookie } from '../../src/lib/chat/token.js'
import { chatFacts } from '../../src/lib/chat/facts.js'
import { quickAnswers } from '../../src/lib/chat/answers.js'
import { chatStatus, statusLine } from '../../src/lib/chat/schedule.js'
import { relayMessage, relayChannel, silentChannel } from '../../src/lib/chat/relay.js'
import { chatCopy, errorText } from '../../src/lib/chat/copy.js'
import { sortInbox, lastPreview, visitorName } from '../../src/lib/chat/inbox.js'
import { retentionCutoff, publicThread, visitorAlert, RETENTION_DAYS } from '../../src/lib/chat/server.js'
import { perform } from '../../src/lib/studio/actions/index.js'
import { fakePayload } from './ordering/fake-payload.js'

// The four states of the two channels.
const BOTH = { sms: true, email: true }
const SMS = { sms: true, email: false }
const EMAIL = { sms: false, email: true }
const NONE = { sms: false, email: false }

// Placeholder data for tests only, never owner facts.
const business = {
  name: 'Pâtisserie Test',
  phone: '+15555550100',
  phoneDisplay: '555-555-0100',
  address: { street: '1, rue Test', city: 'Granby', region: 'QC', postalCode: 'J0J 0J0' },
  google: { cid: '123' },
  sameAs: [
    { url: 'https://www.facebook.com/exemple/', verified: true },
    { url: 'https://www.instagram.com/exemple/', verified: false },
  ],
}
const shop = {
  hours: [
    { day: 'Wednesday', opens: '09:00', closes: '17:00' },
    { day: 'Thursday', opens: '09:00', closes: '17:00' },
  ],
  ordering: { enabled: true },
}
const all = { fr: new Set(['commander', 'carte', 'nous-trouver', 'allergenes', 'confidentialite']), en: new Set(['carte']), es: new Set() }

describe('what a visitor may send', () => {
  test('a message is cleaned, measured after cleaning, and its page loses query and fragment', () => {
    const r = readVisitorPost({ text: '  Bonjour\u0007!\r\n\r\n\r\n\r\n\r\nMerci  ', page: '/merci/?commande=42&jeton=abc#x', locale: 'en', website: '' })
    assert.deepEqual(r.errors, [])
    assert.equal(r.spam, false)
    assert.equal(r.locale, 'en')
    assert.equal(r.value.text, 'Bonjour!\n\n\nMerci')
    assert.equal(r.value.page, '/merci/')
  })

  test('empty, too long, honeypot', () => {
    assert.deepEqual(readVisitorPost({ text: '   ' }).errors, ['empty'])
    assert.deepEqual(readVisitorPost({ text: 'x'.repeat(LIMITS.text + 1) }).errors, ['too_long'])
    assert.equal(readVisitorPost({ text: 'Allo', website: 'http://spam.example' }).spam, true)
  })

  test('contact: a 10-digit phone becomes E.164, an email is lower-cased, anything else is refused', () => {
    assert.deepEqual(parseContact('450 555-0199'), { value: '+14505550199', kind: 'phone' })
    assert.deepEqual(parseContact(' Moi@Exemple.CA '), { value: 'moi@exemple.ca', kind: 'email' })
    assert.equal(parseContact('pas un numéro').error, 'contact_invalid')
    assert.deepEqual(parseContact(''), { value: null, kind: null })
  })

  test('the reply-by-text consent needs a way to reach the visitor', () => {
    const post = readVisitorPost({ intent: 'profile', name: 'Léa', contact: '', replyByConsent: true })
    assert.equal(mergeProfile({}, post).error, 'contact_required')
    const ok = readVisitorPost({ intent: 'profile', name: 'Léa', contact: 'lea@exemple.ca', replyByConsent: 'on' })
    assert.deepEqual(mergeProfile({}, ok), { next: { name: 'Léa', contact: 'lea@exemple.ca', replyByConsent: true } })
  })

  test('with one channel, the consent needs the contact that channel reaches; with none, nothing is asked', () => {
    const phone = readVisitorPost({ intent: 'profile', contact: '450 555-0199', replyByConsent: true })
    const email = readVisitorPost({ intent: 'profile', contact: 'lea@exemple.ca', replyByConsent: true })
    assert.equal(mergeProfile({}, email, SMS).error, 'contact_phone')
    assert.equal(mergeProfile({}, phone, SMS).error, undefined)
    assert.equal(mergeProfile({}, phone, EMAIL).error, 'contact_email')
    assert.equal(mergeProfile({}, email, EMAIL).error, undefined)
    assert.equal(mergeProfile({}, phone, NONE).error, undefined)
    // A plain message never fails on what was saved while the other channel worked.
    const saved = { contact: 'lea@exemple.ca', replyByConsent: true }
    assert.equal(mergeProfile(saved, readVisitorPost({ text: 'Allo' }), SMS).error, undefined)
    assert.match(errorText('contact_phone').fr, /numéro de téléphone/)
    assert.match(errorText('contact_email').en, /email address/)
  })

  test('paths: only this site, no protocol-relative URL', () => {
    assert.equal(cleanPath('//evil.example/x'), null)
    assert.equal(cleanPath('https://evil.example/'), null)
    assert.equal(cleanText('\u0000a'), 'a')
  })

  test('same-origin POST only (Origin, then Sec-Fetch-Site)', () => {
    assert.equal(sameSite(new Headers({ origin: 'https://cocovanillegranby.com', host: 'cocovanillegranby.com' })), true)
    assert.equal(sameSite(new Headers({ origin: 'https://evil.example', host: 'cocovanillegranby.com' })), false)
    assert.equal(sameSite(new Headers({ 'sec-fetch-site': 'cross-site' })), false)
  })
})

describe('the visitor cookie', () => {
  test('only the hash is stored; the secret checks against it', () => {
    const { secret, hash } = newVisitorSecret()
    assert.equal(hash, hashSecret(secret))
    assert.equal(verifySecret(secret, hash), true)
    assert.equal(verifySecret(`${secret}x`, hash), false)
    assert.equal(verifySecret(secret, 'not-a-hash'), false)
  })

  test('cookie value round trip, malformed values refused', () => {
    const { secret } = newVisitorSecret()
    assert.deepEqual(parseCookieValue(cookieValue(42, secret)), { id: 42, secret })
    assert.equal(parseCookieValue('42'), null)
    assert.equal(parseCookieValue('abc.def'), null)
    assert.equal(readCookie('a=1; cv_chat=1; b=2', 'cv_chat'), '1')
  })
})

describe('chatFacts: the widget knows only published facts', () => {
  test('links only to served pages, the visitor’s language first, then French', () => {
    const f = chatFacts({ business, shop, locale: 'en', served: all })
    assert.equal(f.links.menu, '/en/menu/')
    assert.equal(f.links.order, '/commander/')
    assert.equal(f.links.cake, '/commander/#demande')
    assert.equal(f.facebook, 'https://www.facebook.com/exemple/')
    assert.equal(f.maps, 'https://maps.google.com/?cid=123')
    assert.equal(f.mobile, null)
  })

  test('missing facts are null, never guessed; the switch defaults to on', () => {
    const f = chatFacts({ business: {}, shop: {}, locale: 'fr', served: { fr: new Set(), en: new Set(), es: new Set() } })
    assert.equal(f.hours, null)
    assert.equal(f.address, null)
    assert.equal(f.phone, null)
    assert.equal(f.links.order, null)
    assert.equal(f.enabled, true)
    assert.equal(chatFacts({ shop: { chat: { enabled: false } } }).enabled, false)
  })
})

describe('the widget promises a copy only on the channels that work', () => {
  test('chatFacts names them; nothing by default without a provider', () => {
    assert.equal(chatFacts({ channels: BOTH }).replyBy, 'both')
    assert.equal(chatFacts({ channels: SMS }).replyBy, 'sms')
    assert.equal(chatFacts({ channels: EMAIL }).replyBy, 'email')
    assert.equal(chatFacts({ channels: NONE }).replyBy, null)
  })

  test('the words, in the three languages', () => {
    assert.equal(chatCopy('fr').consent('both'), 'M’envoyer aussi la réponse par texto ou courriel')
    assert.equal(chatCopy('fr').consent('sms'), 'M’envoyer aussi la réponse par texto')
    assert.equal(chatCopy('en').consent('email'), 'Also send me the reply by email')
    assert.equal(chatCopy('es').consent('sms'), 'Enviarme también la respuesta por mensaje de texto')
    assert.equal(chatCopy('fr').saved('email'), 'Merci! On vous répond ici, et aussi par courriel.')
    for (const [locale, text] of [['fr', 'Merci! On vous répond ici.'], ['en', 'Thank you! We will reply here.'], ['es', '¡Gracias! Le respondemos aquí.']]) assert.equal(chatCopy(locale).saved(null), text)
  })
})

describe('instant answers', () => {
  test('the allergy answer is always there and always sends people to the phone', () => {
    const none = quickAnswers(chatFacts({ business: {}, shop: {} }), 'fr')
    assert.ok(none.find((a) => a.key === 'allergy'))
    assert.equal(none.find((a) => a.key === 'hours'), undefined)
    const full = quickAnswers(chatFacts({ business, shop, locale: 'fr', served: all }), 'fr')
    const allergy = full.find((a) => a.key === 'allergy')
    assert.match(allergy.text, /555-555-0100/)
    assert.ok(allergy.links.some((l) => l.href === 'tel:+15555550100'))
  })

  test('online ordering is offered only while it is open', () => {
    const open = quickAnswers(chatFacts({ business, shop, served: all }), 'fr').find((a) => a.key === 'order')
    assert.ok(open.links.some((l) => l.href === '/commander/'))
    const closed = quickAnswers(chatFacts({ business, shop: { ...shop, ordering: { enabled: false } }, served: all }), 'fr').find((a) => a.key === 'order')
    assert.ok(!closed.links.some((l) => l.href === '/commander/'))
  })
})

describe('status line: opening hours, never a promised delay', () => {
  // 2026-10-28 is a Wednesday; Granby is UTC−4 in October.
  const wed = (hhmm) => new Date(`2026-10-28T${hhmm}:00-04:00`)
  const schedule = { hours: shop.hours, specialDays: [], closure: null }

  test('open, closed with the next opening, unknown without hours', () => {
    assert.equal(chatStatus(schedule, wed('10:00')).state, 'open')
    const closed = chatStatus(schedule, wed('18:00'))
    assert.equal(closed.state, 'closed')
    assert.ok(closed.reopen instanceof Date)
    assert.equal(chatStatus({ hours: [] }, wed('10:00')).state, 'unknown')
  })

  test('the words never promise minutes', () => {
    for (const now of [wed('10:00'), wed('18:00')]) {
      const line = statusLine(schedule, 'fr', now)
      assert.doesNotMatch(line.text, /minute/i)
    }
    assert.match(statusLine(schedule, 'fr', wed('18:00')).text, /^Fermé · réouverture demain 9 h/)
  })
})

describe('a reply by texto or courriel', () => {
  const conv = { language: 'fr', name: 'Léa', contact: 'lea@exemple.ca', replyByConsent: true }

  test('only when the visitor asked for it and left a contact', () => {
    assert.equal(relayMessage({ ...conv, replyByConsent: false }, 'Oui!'), null)
    assert.equal(relayMessage({ ...conv, contact: null }, 'Oui!'), null)
    const email = relayMessage(conv, 'Oui, pour samedi!', { phone: '555-555-0100' })
    assert.equal(email.channel, 'email')
    assert.match(email.body, /Bonjour Léa,/)
    assert.match(email.html, /Oui, pour samedi!/)
    const sms = relayMessage({ ...conv, contact: '+14505550199' }, 'Oui!')
    assert.equal(sms.channel, 'sms')
    assert.match(sms.body, /STOP/)
  })

  test('only on a channel that works; otherwise the team is told to call or write', () => {
    const byPhone = { ...conv, contact: '+14505550199' }
    assert.equal(relayChannel(conv, BOTH), 'email')
    assert.equal(relayChannel(conv, SMS), null)
    assert.equal(relayChannel(byPhone, SMS), 'sms')
    assert.equal(relayChannel({ ...byPhone, replyByConsent: false }, BOTH), null)
    assert.equal(silentChannel(conv, SMS), 'email')
    assert.equal(silentChannel({ ...byPhone, replyByConsent: false }, NONE), 'sms')
    assert.equal(silentChannel(byPhone, BOTH), null)
    assert.equal(silentChannel({}, NONE), null)
  })

  test('« Envoyer la réponse » while no text leaves: no copy is queued even if the form asks for one, and Studio says to call', async () => {
    const before = process.env.SMS_PROVIDER
    const reply = async (provider) => {
      process.env.SMS_PROVIDER = provider
      const payload = fakePayload({ globals: { business: {}, shop: {} }, collections: { conversations: [{ id: 7, status: 'open', ...conv, contact: '+14505550199', messages: [{ id: 'a', from: 'client', text: 'Allo', at: '2026-10-28T12:00:00Z' }] }] } })
      const r = await perform(payload, { user: { id: 2, role: 'comptoir', name: 'Léa', active: true }, type: 'chat.reply', input: { conversationId: 7, text: 'Oui!', relay: 'true' } })
      return { r, payload, log: JSON.stringify(payload.store['audit-log']) }
    }
    try {
      const off = await reply('log')
      assert.equal(off.r.message, 'Réponse envoyée · visible sur le site seulement : appelez aussi le visiteur')
      assert.equal((off.payload.store.messages || []).length, 0)
      assert.equal(off.payload.store.conversations[0].messages.at(-1).text, 'Oui!')
      assert.doesNotMatch(off.log, /450|Oui!/)
      const on = await reply('twilio')
      assert.equal(on.r.message, 'Réponse envoyée · visible sur le site · texto dans 30 s')
      assert.equal(on.payload.store.messages[0].template, 'chat_reply')
    } finally {
      if (before === undefined) delete process.env.SMS_PROVIDER
      else process.env.SMS_PROVIDER = before
    }
  })
})

describe('the alert to the team’s phones', () => {
  const said = (from, at) => ({ id: at, from, text: 'Allergie aux noix', at: `2026-10-28T${at}Z` })
  const thread = (...messages) => ({ id: 12, name: 'Léa', contact: 'lea@exemple.ca', messages })

  test('a new message rings, with a link to the conversation and nothing of what was written', () => {
    const a = visitorAlert(thread(said('client', '12:00:00')))
    assert.deepEqual(a, { title: 'Nouveau message sur le site', body: 'Un visiteur attend votre réponse.', url: '/messages/12/', tag: 'message-12' })
  })

  test('messages in a row ring once; later, or after the shop’s reply, it rings again', () => {
    const first = said('client', '12:00:00')
    assert.equal(visitorAlert(thread(first, said('client', '12:01:30'))), null)
    assert.ok(visitorAlert(thread(first, said('client', '12:06:00'))))
    assert.ok(visitorAlert(thread(first, said('shop', '12:01:00'), said('client', '12:01:30'))))
    assert.equal(visitorAlert(thread(first, said('shop', '12:01:00'))), null)
    assert.equal(visitorAlert(thread()), null)
  })
})

describe('Studio inbox and retention', () => {
  test('unread first, then the most recent; the shop’s own last word is « Vous : »', () => {
    const list = sortInbox([
      { id: 1, unreadForShop: 0, lastMessageAt: '2026-10-28T12:00:00Z' },
      { id: 2, unreadForShop: 2, lastMessageAt: '2026-10-27T12:00:00Z' },
      { id: 3, unreadForShop: 0, lastMessageAt: '2026-10-28T13:00:00Z' },
    ])
    assert.deepEqual(list.map((c) => c.id), [2, 3, 1])
    assert.equal(lastPreview({ messages: [{ from: 'shop', text: 'Merci!' }] }), 'Vous : Merci!')
    assert.equal(visitorName({}), 'Internaute')
  })

  test('conversations are deleted 90 days after their last message', () => {
    assert.equal(RETENTION_DAYS, 90)
    const now = new Date('2026-10-28T12:00:00Z')
    assert.equal(retentionCutoff(now).toISOString(), '2026-07-30T12:00:00.000Z')
  })

  test('the public thread exposes no contact detail, and no copy while no email leaves', () => {
    const before = process.env.EMAIL_PROVIDER
    process.env.EMAIL_PROVIDER = 'log'
    try {
      const t = publicThread({ status: 'open', messages: [{ id: 'a', from: 'client', text: 'Allo', at: '2026-10-28T12:00:00Z' }], name: 'Léa', contact: 'lea@exemple.ca', replyByConsent: true, unreadForVisitor: 1 })
      assert.deepEqual(t.profile, { name: 'Léa', hasContact: true, replyBy: null })
      assert.doesNotMatch(JSON.stringify(t), /lea@exemple\.ca/)
    } finally {
      if (before === undefined) delete process.env.EMAIL_PROVIDER
      else process.env.EMAIL_PROVIDER = before
    }
  })
})
