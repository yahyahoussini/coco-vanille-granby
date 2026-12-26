'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FLOW, atelierCopy } from './atelier-copy'
import { Sketch } from './AtelierSketch'
import { AtelierTicket } from './AtelierTicket'
import { DesignStep, clampGuests, dayLabel, isClosed } from './AtelierScreens'

// L'atelier (custom cake, /commander/#demande): the whole request played one question at a time, in the order the
// shop needs them: the occasion and the day first, then the cake (people, shape, flavour, decoration, message), then
// the ideas and any allergy, then who to call, and a last read of the order slip before it leaves. A pastry chef's
// sketch redraws with each answer, a candle lights for each step, and the box closes over the cake when it is sent.
//
// Enhancement only. The server renders the plain RequestForm; this component writes its own answers into that form
// and, for the steps a person types (ideas and photos, name, phone), shows the form's own fields one group at a time
// (data-wiz on the section, motion.css « L'atelier »). The POST to /svc/demande/, the fields and every server check
// stay as they are. Without JavaScript, or when the server sent the form back with errors, the plain form shows and
// nothing here renders; « Je préfère le formulaire » brings the plain form back with the answers kept.

const SPRINKLE = ['#d78ca0', '#c99558', '#a8b49a', '#983a52', '#f2e8d8', '#c9a96a']
const ATELIER_LINE = /^(Mon dessin dans l’atelier|My drawing in the workshop)/
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// A small burst of sprinkles from an element (the button pressed).
function burst(el) {
  if (!el || reduced()) return
  const host = document.createElement('span')
  host.className = 'atelier-burst'
  host.setAttribute('aria-hidden', 'true')
  const r = el.getBoundingClientRect()
  Object.assign(host.style, { position: 'fixed', left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px`, zIndex: 130 })
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const dot = document.createElement('i')
    dot.style.setProperty('--bx', `${Math.cos(a) * (34 + (i % 3) * 10)}px`)
    dot.style.setProperty('--by', `${Math.sin(a) * (26 + (i % 2) * 12)}px`)
    dot.style.setProperty('--c', SPRINKLE[i % SPRINKLE.length])
    host.append(dot)
  }
  document.body.append(host)
  window.setTimeout(() => host.remove(), 700)
  try {
    navigator.vibrate?.(8)
  } catch {}
}

const readForm = (form) => {
  const v = (n) => form?.querySelector(`#f-${n}`)?.value?.trim() || ''
  const details = v('details')
    .split('\n')
    .filter((l) => !ATELIER_LINE.test(l))
    .join(' ')
    .trim()
  return { details, photos: form?.querySelector('#f-photos')?.files?.length || 0, firstName: v('firstName'), lastName: v('lastName'), phone: v('phone'), email: v('email') }
}

export function CakeAtelier({ locale = 'fr' }) {
  const c = atelierCopy(locale)
  const total = FLOW.length
  const [live, setLive] = useState(false)
  const [idx, setIdx] = useState(0)
  const [dir, setDir] = useState('fwd')
  const [rain, setRain] = useState(0)
  const [sending, setSending] = useState(false)
  const [slots, setSlots] = useState({ head: null, nav: null })
  const [bounds, setBounds] = useState({ min: '', max: '', closed: [], messageMax: 30, hint: '', allergyHint: '' })
  const [fv, setFv] = useState(readForm(null))
  const [pins, setPins] = useState([])
  const [returnTo, setReturnTo] = useState(null)
  const [nudge, setNudge] = useState(0)
  const [s, setS] = useState({ occasion: '', otherOpen: false, date: '', guests: 10, shape: 'rond', flavour: '', decor: 'framboises', cream: c.creams[0][0], message: '', allergy: null })
  const root = useRef(null)
  const heading = useRef(null)
  const moved = useRef(false) // a step was changed: only then does the focus follow
  const state = useRef({})
  const step = FLOW[idx]
  const typed = Boolean(step.fields)

  const section = () => root.current?.closest('.order-request')
  const form = () => section()?.querySelector('form.order-form')
  const field = (name) => section()?.querySelector(`#f-${name}`)
  const write = (name, value) => {
    const el = field(name)
    if (!el || el.value === value) return
    el.value = value
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }

  // Turn on only with a fresh form: errors sent back by the server keep the plain form, so each one stays in view.
  useEffect(() => {
    const sec = section()
    const f = form()
    if (!sec || !f || sec.querySelector('.form-hint-again')) return
    const date = field('eventDate')
    // The form's own limits, read from its fields: the first and last day, the days the shop is closed, the message's length.
    setBounds({ min: date?.min || '', max: date?.max || '', closed: (date?.dataset.closed || '').split(' ').filter(Boolean).map(Number), messageMax: field('cakeMessage')?.maxLength || 30, hint: sec.querySelector('#f-eventDate-hint')?.textContent || '', allergyHint: sec.querySelector('#f-hasAllergy-hint')?.textContent || '' })
    setS((old) => ({ ...old, occasion: field('occasion')?.value || '', date: date?.value || '', guests: clampGuests(field('guests')?.value || 10), message: field('cakeMessage')?.value || '', allergy: field('hasAllergy')?.checked ? true : null }))
    setSlots({ head: sec.querySelector('[data-wiz-slot="head"]'), nav: sec.querySelector('[data-wiz-slot="nav"]') })
    setFv(readForm(f))

    let urls = []
    const onInput = (e) => {
      setFv(readForm(f))
      if (e.target?.id === 'f-photos') {
        urls.forEach((u) => URL.revokeObjectURL(u))
        urls = [...(e.target.files || [])].filter((file) => file.type.startsWith('image/')).slice(0, 3).map((file) => URL.createObjectURL(file))
        setPins(urls)
      }
    }
    // Enter in a typed step goes to the next question instead of sending a half-filled request.
    const onKey = (e) => {
      const t = e.target
      if (!state.current.live) return
      if (e.key !== 'Enter' || t.tagName !== 'INPUT' || ['checkbox', 'file', 'submit', 'button'].includes(t.type)) return
      if (state.current.id === 'send') return
      e.preventDefault()
      state.current.next?.()
    }
    const onSubmit = (e) => state.current.live && state.current.submit?.(e)
    const onShow = (e) => e.persisted && state.current.unsend?.()
    f.addEventListener('input', onInput)
    f.addEventListener('change', onInput)
    f.addEventListener('keydown', onKey)
    f.addEventListener('submit', onSubmit)
    window.addEventListener('pageshow', onShow)
    sec.dataset.atelier = 'on'
    setLive(true)
    return () => {
      f.removeEventListener('input', onInput)
      f.removeEventListener('change', onInput)
      f.removeEventListener('keydown', onKey)
      f.removeEventListener('submit', onSubmit)
      window.removeEventListener('pageshow', onShow)
      urls.forEach((u) => URL.revokeObjectURL(u))
      for (const k of ['atelier', 'step', 'wiz', 'sending']) delete sec.dataset[k]
      f.noValidate = false
    }
  }, [])

  // The answers given here go into the real form as soon as they change.
  useEffect(() => {
    if (!live) return
    const flavourName = (c.flavours.find((x) => x[0] === s.flavour) || [null, ''])[1]
    write('occasion', s.occasion.trim())
    write('eventDate', s.date)
    write('guests', String(s.guests))
    write('flavour', flavourName)
    write('cakeMessage', s.message)
    const allergy = field('hasAllergy')
    if (allergy && s.allergy !== null) allergy.checked = s.allergy
  }, [live, s])

  // The drawing's line (shape, decoration, cream) goes into « details » only as the request leaves, so the idea box
  // holds the person's own words alone while they type; Studio reads the line back as a small drawing.
  const drawing = () => c.detailsLine({ shape: c.shapeWord[s.shape], decor: (c.decors.find((d) => d[0] === s.decor) || ['', ''])[1].toLowerCase(), cream: (c.creams.find((x) => x[0] === s.cream) || ['', ''])[1].toLowerCase() })
  const ownWords = (text) =>
    String(text || '')
      .split('\n')
      .filter((l) => !ATELIER_LINE.test(l))
      .join('\n')
      .trim()
  const putDrawing = (on) => {
    const details = field('details')
    if (details) details.value = [on ? drawing() : '', ownWords(details.value)].filter(Boolean).join('\n')
  }

  // Which part shows: the atelier's own screen, or one group of the form's fields (with the sketch beside it).
  useEffect(() => {
    const sec = section()
    const f = form()
    if (!live || !sec || !f) return
    sec.dataset.step = typed ? 'form' : 'play'
    if (typed) sec.dataset.wiz = step.id
    else delete sec.dataset.wiz
    f.noValidate = true
    sec.querySelectorAll('.is-wiz-on').forEach((el) => el.classList.remove('is-wiz-on'))
    for (const name of step.fields || []) field(name)?.closest('.field, .check')?.classList.add('is-wiz-on')
  }, [live, idx])

  useEffect(() => {
    if (!live || !heading.current || !moved.current) return
    const first = typed && step.id !== 'send' && window.matchMedia('(pointer: fine)').matches ? field(step.fields[0]) : null
    ;(first && first.type !== 'file' ? first : heading.current).focus({ preventScroll: true })
    // The question is what must be in view after a step changes (on a phone the sketch sits above it).
    if (idx > 0 || returnTo !== null) {
      const top = heading.current.getBoundingClientRect().top
      if (top < 0 || top > window.innerHeight * 0.45) heading.current.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' })
    }
  }, [idx, live])

  const flavourColor = useMemo(() => (c.flavours.find((f) => f[0] === s.flavour) || c.flavours[4])[2], [s.flavour, c])

  // Is a step answered well enough to go on? Typed steps use the browser's own checks on the real fields.
  const check = (i, report) => {
    const st = FLOW[i]
    if (st.id === 'occasion') return s.occasion.trim().length > 0
    if (st.id === 'allergy') return s.allergy !== null
    if (st.id === 'date') return Boolean(s.date) && (!bounds.min || s.date >= bounds.min) && (!bounds.max || s.date <= bounds.max) && !isClosed(s.date, bounds.closed)
    for (const name of st.fields || []) {
      const el = field(name)
      if (el && !el.checkValidity()) {
        if (report) {
          el.reportValidity()
          if (!reduced()) el.closest('.field')?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 380, easing: 'ease-out' })
        }
        return false
      }
    }
    return true
  }

  // From the last step's slip, a line changed brings the person straight back to the slip, not through every step.
  const sendAt = FLOW.findIndex((x) => x.id === 'send')
  const goTo = (n, el) => {
    moved.current = true
    burst(el)
    setNudge(0)
    setDir(n < idx ? 'back' : 'fwd')
    setIdx(Math.max(0, Math.min(total - 1, n)))
  }
  const next = (el) => {
    if (!check(idx, true)) return
    if (idx === FLOW.findIndex((x) => x.id === 'message')) setRain((r) => r + 1)
    if (returnTo !== null) {
      setReturnTo(null)
      goTo(returnTo, el)
      return
    }
    goTo(idx + 1, el)
  }
  const submit = (e) => {
    for (let i = 0; i < total; i++) {
      if (check(i, false)) continue
      e.preventDefault()
      goTo(i)
      window.setTimeout(() => check(i, true), 60)
      return
    }
    putDrawing(true)
    burst(e.submitter)
    try {
      navigator.vibrate?.([10, 40, 10])
    } catch {}
    section().dataset.sending = 'on'
    setSending(true)
  }
  const unsend = () => {
    delete section()?.dataset.sending
    putDrawing(false)
    setSending(false)
  }
  state.current = { live, id: step.id, next: () => next(), submit, unsend }

  // Before it turns on (and after « Je préfère le formulaire »), only an empty anchor, so it can find its form.
  if (!live) return <span ref={root} hidden />

  const set = (patch) => setS((old) => ({ ...old, ...patch }))
  const pick = (patch, el) => {
    set(patch)
    burst(el)
  }
  // The plain form keeps every answer, the drawing's line included (written into « details », where it can be read).
  const plain = () => {
    putDrawing(true)
    const sec = section()
    if (sec) for (const k of ['atelier', 'step', 'wiz']) delete sec.dataset[k]
    sec?.querySelectorAll('.is-wiz-on').forEach((el) => el.classList.remove('is-wiz-on'))
    if (form()) form().noValidate = false
    setLive(false)
  }

  // The order slip: one line per question already answered (all of them on the last step).
  const at = (id) => FLOW.findIndex((x) => x.id === id)
  const name = (list, key) => (list.find((x) => x[0] === key) || ['', ''])[1]
  const lineValue = {
    occasion: s.occasion,
    date: dayLabel(s.date, locale),
    guests: c.people(s.guests),
    shape: c.shapeWord[s.shape],
    flavour: name(c.flavours, s.flavour || 'surprise'),
    decor: `${name(c.decors, s.decor)} · ${name(c.creams, s.cream)}`,
    message: s.message ? `« ${s.message} »` : c.noMessage,
    idea: [fv.photos ? c.photosCount(fv.photos) : '', fv.details.length > 46 ? `${fv.details.slice(0, 44)}…` : fv.details].filter(Boolean).join(' · ') || c.nothing,
    allergy: s.allergy ? c.allergyShort.yes : c.allergyShort.no,
    name: [fv.firstName, fv.lastName].filter(Boolean).join(' '),
    contact: [fv.phone, fv.email].filter(Boolean).join(' · '),
  }
  const lines = FLOW.filter((x, i) => x.id !== 'send' && (i < idx || step.id === 'send') && lineValue[x.id]).map((x) => ({ key: x.id, step: at(x.id), label: c.ticket[x.id], value: lineValue[x.id] }))

  const q = c.questions[step.id]
  const ready = check(idx, false)
  const lit = sending ? total : idx
  const level = c.level(idx + 1, total, c.chapters[step.chapter])
  const head = (
    <div className="atelier-screen atelier-wiz-head" data-dir={dir} key={idx}>
      <p className="atelier-level">{level}</p>
      <h3 ref={heading} tabIndex={-1}>
        {q.q}
      </h3>
      {q.hint ? <p className="atelier-note">{q.hint}</p> : null}
      {step.id === 'send' ? (
        <AtelierTicket
          title={c.ticketTitle}
          lines={lines}
          onEdit={(i) => {
            setReturnTo(sendAt)
            goTo(i)
          }}
        />
      ) : null}
    </div>
  )
  const nav = (
    <div className="atelier-nav" key={`nav-${idx}`}>
      {idx > 0 && returnTo === null && (
        <button type="button" className="btn btn-quiet" onClick={(e) => goTo(idx - 1, e.currentTarget)}>
          {c.back}
        </button>
      )}
      {step.id !== 'send' && (
        <button type="button" className="btn btn-primary" aria-disabled={!typed && !ready ? 'true' : undefined} aria-describedby={!typed && !ready ? 'atelier-why' : undefined} onClick={(e) => (typed || ready ? next(e.currentTarget) : setNudge((n) => n + 1))}>
          {returnTo !== null ? c.toSlip : c.next}
        </button>
      )}
      {!typed && !ready && (
        <p className="atelier-why" id="atelier-why" role="status" data-nudge={nudge > 0 ? '' : undefined}>
          {nudge > 0 ? (step.id === 'date' && isClosed(s.date, bounds.closed) ? c.why.closed : c.why[step.id] || c.why.any) : ''}
        </p>
      )}
      <button type="button" className="atelier-plain" onClick={plain}>
        {c.plainForm}
      </button>
    </div>
  )

  return (
    <div className="atelier" ref={root}>
      <div className="atelier-stage">
        <div className="atelier-candles" aria-hidden="true">
          {FLOW.map((x, i) => (
            <span key={x.id} className={`atelier-candle ${i < lit ? 'is-lit' : ''}${i === idx && !sending ? ' is-now' : ''}`} />
          ))}
        </div>
        <Sketch s={s} c={c} flavourColor={flavourColor} dateLabel={dayLabel(s.date, locale, true)} boxed={sending} />
        {pins.length > 0 && step.id !== 'send' && (
          <div className="atelier-pins" aria-hidden="true">
            {pins.map((u, i) => (
              <img key={u} src={u} alt="" style={{ '--i': i }} />
            ))}
          </div>
        )}
        <div className="atelier-caption">
          <span>{sending ? c.sending : c.sketchCaption}</span>
          <span>{c.sizes(s.guests)}</span>
        </div>
        {step.id !== 'send' && <AtelierTicket title={c.ticketTitle} lines={lines} current={idx - 1} />}
        {rain > 0 && (
          <div className="atelier-sprinkles" key={rain} aria-hidden="true">
            {Array.from({ length: 36 }, (_, i) => (
              <i key={i} style={{ '--x': `${(i * 37) % 100}%`, '--c': SPRINKLE[i % SPRINKLE.length], '--dx': `${((i * 13) % 60) - 30}px`, '--r': `${180 + ((i * 47) % 360)}deg`, '--delay': `${(i % 9) * 0.06}s`, '--d': `${1.2 + (i % 5) * 0.12}s` }} />
            ))}
          </div>
        )}
      </div>

      <div className="atelier-play">
        {!typed && (
          <>
            <div className="atelier-screen" data-dir={dir} key={idx}>
              <p className="atelier-level">{level}</p>
              <h3 ref={heading} tabIndex={-1}>
                {q.q}
              </h3>
              {q.hint ? <p className="atelier-note">{q.hint}</p> : null}
              <DesignStep id={step.id} s={s} c={c} set={set} pick={pick} next={() => next()} locale={locale} bounds={bounds} question={q.q} />
            </div>
            {nav}
          </>
        )}
      </div>
      {typed && slots.head && createPortal(head, slots.head)}
      {typed && slots.nav && createPortal(nav, slots.nav)}
    </div>
  )
}
