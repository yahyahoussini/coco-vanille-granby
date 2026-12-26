// Custom-cake request form: validation, private photos, answerBy = +24 h, "request received" queued.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { cleanRequest, checkPhotos, submitRequest, photosNotKept } from '../../../src/lib/ordering/requests.js'
import { allow, full } from '../../../src/lib/ordering/rate-limit.js'
import { notifyRequestReceived } from '../../../src/lib/messaging/notify.js'
import { normalizePhone } from '../../../src/lib/ordering/customer.js'
import { fakePayload } from './fake-payload.js'
import { shop, local } from './fixtures.js'

const NOW = local('2026-10-27', '10:00')
const input = (over = {}) => ({ occasion: 'Anniversaire', guests: '20', eventDate: '2026-11-14', flavour: 'Vanille', cakeMessage: 'Bonne fête Léo', details: 'Rose', hasAllergy: 'on', firstName: 'Léa', phone: '450 555-0123', email: 'lea@example.test', ...over })
const file = (type, size) => ({ type, size, name: 'x', arrayBuffer: async () => new ArrayBuffer(size) })

describe('request form', () => {
  test('a complete request is clean', () => {
    const { values, errors } = cleanRequest(input(), { now: NOW })
    assert.deepEqual(errors, [])
    assert.equal(values.guests, 20)
    assert.equal(values.hasAllergy, true)
    assert.equal(values.customer.phone, '+14505550123')
  })

  test('required fields, dates from tomorrow to 12 months, phone required', () => {
    const codes = (over) => cleanRequest(input(over), { now: NOW }).errors.map((e) => e.code)
    assert.deepEqual(codes({ occasion: ' ' }), ['occasion_required'])
    assert.deepEqual(codes({ guests: '0' }), ['guests_invalid'])
    assert.deepEqual(codes({ guests: 'beaucoup' }), ['guests_invalid'])
    assert.deepEqual(codes({ eventDate: '2026-10-27' }), ['date_too_soon'])
    assert.deepEqual(codes({ eventDate: '2027-12-01' }), ['date_too_far'])
    assert.deepEqual(codes({ phone: '' }), ['phone_required'])
    assert.deepEqual(codes({ email: 'x@' }), ['email_invalid'])
  })

  test('no pickup on a day the shop is closed: a weekday with no hours, or a closed special day', () => {
    const open = shop({ specialDays: [{ date: '2026-11-14T12:00:00.000Z', state: 'closed' }] })
    const codes = (eventDate, s = open) => cleanRequest(input({ eventDate }), { now: NOW, shop: s }).errors.map((e) => e.code)
    assert.deepEqual(codes('2026-11-09'), ['date_closed']) // a Monday
    assert.deepEqual(codes('2026-11-14'), ['date_closed'])
    assert.deepEqual(codes('2026-11-13'), [])
    assert.deepEqual(codes('2026-11-09', shop({ hours: [] })), [], 'hours not known: nothing is refused')
  })

  test('the message on a cake: 30 characters as the site promises; a longer one is said, never cut', () => {
    const check = (cakeMessage) => cleanRequest(input({ cakeMessage }), { now: NOW })
    assert.deepEqual(check(' Bonne  fête Léa ').values.cakeMessage, 'Bonne fête Léa')
    assert.deepEqual(check('é'.repeat(30)).errors, [])
    const long = check('Joyeux anniversaire Marie-Pierre')
    assert.deepEqual(long.errors.map((e) => [e.code, e.field]), [['message_too_long', 'cakeMessage']])
    assert.equal(long.values.cakeMessage, 'Joyeux anniversaire Marie-Pierre')
  })

  test('photos: three at most, JPEG/PNG/WebP, 10 MB each', () => {
    assert.deepEqual(checkPhotos([file('image/jpeg', 100)]).errors, [])
    assert.equal(checkPhotos([1, 2, 3, 4].map(() => file('image/png', 10))).errors[0].code, 'photos_too_many')
    assert.equal(checkPhotos([file('image/heic', 10)]).errors[0].code, 'photo_type')
    assert.equal(checkPhotos([file('image/jpeg', 11 * 1024 * 1024)]).errors[0].code, 'photo_too_big')
    assert.deepEqual(checkPhotos([{ size: 0 }]).photos, [])
  })

  test('phone numbers become E.164', () => {
    assert.equal(normalizePhone('450-372-7177'), '+14503727177')
    assert.equal(normalizePhone('1 (450) 372-7177'), '+14503727177')
    assert.equal(normalizePhone('+33 1 23 45 67 89'), '+33123456789')
    assert.equal(normalizePhone('123'), null)
  })

  test('stored with answerBy = +24 h and private photos; the confirmation is queued (email first)', async () => {
    const payload = fakePayload({ globals: { business: { phoneDisplay: '450-372-7177', address: { street: '3, rue Court', city: 'Granby' } } } })
    const { request, errors } = await submitRequest(payload, { input: input(), files: [file('image/jpeg', 2048)], now: NOW })
    assert.deepEqual(errors, [])
    assert.equal(request.status, 'new')
    assert.equal(new Date(request.answerBy).getTime() - NOW.getTime(), 24 * 3600 * 1000)
    assert.equal(request.eventDate, '2026-11-14T12:00:00.000Z')
    assert.equal(request.photos.length, 1)
    assert.equal(payload.store['request-photos'].length, 1)
    assert.match(request.accessToken, /^[\w-]{12}$/)
    const [message] = await notifyRequestReceived(payload, request)
    assert.equal(message.channel, 'email')
    assert.equal(message.template, 'request_received')
    assert.equal(message.status, 'queued')
    assert.match(message.body, /nous vous appellerons/)
  })

  test('a photo the server cannot keep never costs the request; an unreadable image goes back to the customer', async () => {
    const jpeg = await sharp({ create: { width: 12, height: 12, channels: 3, background: '#f4dfe3' } }).jpeg().toBuffer()
    const photo = { type: 'image/jpeg', size: jpeg.length, name: 'x', arrayBuffer: async () => jpeg }
    // The live server's folder was read-only: every request with a photo was refused (2026-12-23).
    const readOnly = () => {
      const payload = fakePayload({ globals: { business: {} } })
      const create = payload.create.bind(payload)
      payload.create = async (args) => {
        if (args.collection === 'request-photos') throw new Error('EROFS: read-only file system')
        return create(args)
      }
      return payload
    }
    const { request, errors } = await submitRequest(readOnly(), { input: input(), files: [photo, photo], now: NOW })
    assert.deepEqual(errors, [])
    assert.deepEqual(request.photos, [])
    assert.equal(photosNotKept(request), 'Photos non reçues (2) : les demander au client')
    assert.equal(request.timeline[0].note, 'Allergie signalée : appeler le client')
    const broken = await submitRequest(readOnly(), { input: input(), files: [file('image/jpeg', 64)], now: NOW })
    assert.equal(broken.request, null)
    assert.equal(broken.errors[0].code, 'photo_unreadable')
    const kept = await submitRequest(fakePayload({ globals: { business: {} } }), { input: input(), files: [photo], now: NOW })
    assert.equal(photosNotKept(kept.request), null)
  })

  test('the anti-spam limit: looking at a count never adds to it, and it clears after ten minutes', () => {
    const now = Date.UTC(2026, 11, 23, 15)
    for (let i = 0; i < 5; i++) {
      assert.equal(full('demande-recue:203.0.113.7', { now }), false, `before request ${i + 1}`)
      assert.equal(allow('demande-recue:203.0.113.7', { now }), true, `request ${i + 1}`)
    }
    assert.equal(full('demande-recue:203.0.113.7', { now }), true)
    assert.equal(allow('demande-recue:203.0.113.7', { now }), false)
    assert.equal(full('demande-recue:203.0.113.8', { now }), false, 'another customer')
    assert.equal(full('demande-recue:203.0.113.7', { now: now + 10 * 60 * 1000 }), false)
  })

  test('without email the confirmation is a one-segment SMS', async () => {
    const payload = fakePayload({ globals: { business: {} } })
    const { request } = await submitRequest(payload, { input: input({ email: '' }), now: NOW })
    const [message] = await notifyRequestReceived(payload, request)
    assert.equal(message.channel, 'sms')
    assert.equal(message.segments, 1)
  })
})
