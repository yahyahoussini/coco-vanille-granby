'use client'
import { useEffect, useMemo, useRef, useState } from 'react'

// L'atelier (custom cake, /commander/#demande): the request form played as a small game. One choice per screen, a
// pastry chef's sketch that redraws with each choice (the cake grows, the fruit drops on, the message is piped), a
// candle lit for each step and sprinkles at the end. Enhancement only: the server renders the plain RequestForm and
// this component writes its answers into that same form (occasion, guests, flavour, cakeMessage, details), so the
// POST to /svc/demande/ and every check stay as they are. Without JavaScript, or when the server sent the form back
// with errors, the plain form shows and nothing here renders. Styles: motion.css (« L'atelier »).

const SPRINKLE = ['#d78ca0', '#c99558', '#a8b49a', '#983a52', '#f2e8d8', '#c9a96a']

const COPY = {
  fr: {
    title: 'Dessinez votre gâteau',
    level: (n, total) => `Étape ${n} sur ${total}`,
    next: 'Continuer',
    back: 'Retour',
    finish: 'Mon gâteau est prêt',
    plainForm: 'Je préfère le formulaire',
    edit: 'Modifier mon dessin',
    sketchCaption: 'Votre croquis, redessiné à chaque choix',
    doneTitle: 'Bravo, votre gâteau est dessiné!',
    doneText: 'Dernière étape plus bas: le jour de cueillette, une photo si vous en avez une, et votre téléphone. La boutique vous appelle avec un prix; rien n’est préparé avant votre accord.',
    toForm: 'Choisir le jour et envoyer',
    other: 'Autre chose',
    otherLabel: 'Quelle occasion?',
    people: (n) => `${n} personnes`,
    steps: [
      { q: 'C’est pour quelle occasion?' },
      { q: 'Pour combien de personnes?' },
      { q: 'Quelle forme?' },
      { q: 'Quelle saveur à l’intérieur?' },
      { q: 'Le décor et la couleur de la crème' },
      { q: 'Un message écrit sur le dessus?', hint: 'Facultatif. Écrit à la main par la boutique.' },
    ],
    occasions: [
      ['Anniversaire', 'bougies, chiffre'],
      ['Baptême', 'tons doux'],
      ['Mariage', 'deux étages'],
      ['Fête au bureau', 'format rectangle'],
      ['Finissants', 'année, chapeau'],
    ],
    sizes: (g) => (g <= 8 ? 'Rond de 15 cm (6 po) · 6 à 8 parts' : g <= 12 ? 'Rond de 20 cm (8 po) · 10 à 12 parts' : g <= 20 ? 'Rond de 25 cm (10 po) · 16 à 20 parts' : 'Grand rectangle ou deux étages'),
    shapes: [
      ['rond', 'Rond', ''],
      ['rect', 'Rectangle', 'à partager'],
      ['deux', 'Deux étages', 'à partir d’environ 25 personnes'],
    ],
    flavours: [
      ['framboises', 'Framboises', '#d9586f'],
      ['fraises', 'Fraises', '#e46a5e'],
      ['chocolat', 'Chocolat', '#6b4130'],
      ['redvelvet', 'Red velvet', '#a8323e'],
      ['surprise', 'La boutique propose', '#f2e8d8'],
    ],
    decors: [
      ['framboises', 'Framboises'],
      ['fraises', 'Fraises'],
      ['perles', 'Perles dorées'],
      ['rosaces', 'Rosaces de crème'],
      ['copeaux', 'Copeaux blancs'],
    ],
    creams: [
      ['#fffaf0', 'Vanille'],
      ['#f6d5dc', 'Rose poudré'],
      ['#dbe7f2', 'Bleu tendre'],
      ['#e3c39d', 'Caramel'],
    ],
    messageLabel: 'Message sur le gâteau',
    shapeWord: { rond: 'rond', rect: 'rectangle', deux: 'deux étages' },
    detailsLine: (s) => `Mon dessin dans l’atelier : forme ${s.shape}, décor ${s.decor}, crème ${s.cream}.`,
  },
  en: {
    title: 'Draw your cake',
    level: (n, total) => `Step ${n} of ${total}`,
    next: 'Next',
    back: 'Back',
    finish: 'My cake is ready',
    plainForm: 'I prefer the form',
    edit: 'Change my drawing',
    sketchCaption: 'Your sketch, redrawn with each choice',
    doneTitle: 'Well done, your cake is drawn!',
    doneText: 'Last step below: the pickup day, a photo if you have one, and your phone number. The shop calls you with a price; nothing is made before you agree.',
    toForm: 'Pick the day and send',
    other: 'Something else',
    otherLabel: 'Which occasion?',
    people: (n) => `${n} people`,
    steps: [
      { q: 'What is the occasion?' },
      { q: 'How many people?' },
      { q: 'Which shape?' },
      { q: 'Which flavour inside?' },
      { q: 'Decoration and cream colour' },
      { q: 'A message written on top?', hint: 'Optional. Written by hand at the shop.' },
    ],
    occasions: [
      ['Birthday', 'candles, number'],
      ['Baptism', 'soft colours'],
      ['Wedding', 'two tiers'],
      ['Office party', 'sheet cake'],
      ['Graduation', 'year, cap'],
    ],
    sizes: (g) => (g <= 8 ? 'Round 6 in (15 cm) · 6 to 8 slices' : g <= 12 ? 'Round 8 in (20 cm) · 10 to 12 slices' : g <= 20 ? 'Round 10 in (25 cm) · 16 to 20 slices' : 'Large sheet or two tiers'),
    shapes: [
      ['rond', 'Round', ''],
      ['rect', 'Sheet', 'to share'],
      ['deux', 'Two tiers', 'from about 25 people'],
    ],
    flavours: [
      ['framboises', 'Raspberry', '#d9586f'],
      ['fraises', 'Strawberry', '#e46a5e'],
      ['chocolat', 'Chocolate', '#6b4130'],
      ['redvelvet', 'Red velvet', '#a8323e'],
      ['surprise', 'Shop’s choice', '#f2e8d8'],
    ],
    decors: [
      ['framboises', 'Raspberries'],
      ['fraises', 'Strawberries'],
      ['perles', 'Gold pearls'],
      ['rosaces', 'Cream rosettes'],
      ['copeaux', 'White curls'],
    ],
    creams: [
      ['#fffaf0', 'Vanilla'],
      ['#f6d5dc', 'Dusty pink'],
      ['#dbe7f2', 'Soft blue'],
      ['#e3c39d', 'Caramel'],
    ],
    messageLabel: 'Message on the cake',
    shapeWord: { rond: 'round', rect: 'sheet', deux: 'two tiers' },
    detailsLine: (s) => `My drawing in the workshop: shape ${s.shape}, decoration ${s.decor}, cream ${s.cream}.`,
  },
}
COPY.es = COPY.en

const clampGuests = (n) => Math.max(1, Math.min(80, Math.round(Number(n) || 10)))

// A small burst of sprinkles from an element (the button pressed).
function burst(el) {
  if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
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

function Toppings({ kind, cx, cy, rx, ry }) {
  const n = kind === 'perles' ? 18 : kind === 'rosaces' || kind === 'copeaux' ? 12 : 9
  return (
    <g key={kind}>
      {Array.from({ length: n }, (_, i) => {
        const a = Math.PI * (i / (n - 1))
        const x = cx - rx * Math.cos(a) * 0.9
        const y = cy - ry * Math.sin(a) * 0.68
        const style = { '--i': i }
        if (kind === 'framboises')
          return (
            <g className="sk-drop" style={style} key={i}>
              <circle cx={x} cy={y - 5} r="6" fill="#c2405a" stroke="#3b241c" strokeWidth="1.2" />
              <circle cx={x - 2} cy={y - 7} r="1.1" fill="#fff" />
            </g>
          )
        if (kind === 'fraises')
          return (
            <g className="sk-drop" style={style} key={i}>
              <path d={`M${x - 6} ${y - 8} q6 -6 12 0 l-6 12z`} fill="#d84b4b" stroke="#3b241c" strokeWidth="1.2" />
              <path d={`M${x - 4} ${y - 9} l4 -4 l4 4`} stroke="#4d5a3c" fill="none" strokeWidth="1.4" />
            </g>
          )
        if (kind === 'perles') return <circle className="sk-drop" style={style} key={i} cx={x} cy={y - 3} r="3.3" fill="#c9a96a" stroke="#3b241c" strokeWidth="0.8" />
        if (kind === 'copeaux') return <path className="sk-drop" style={style} key={i} d={`M${x - 5} ${y - 2} q3 -10 6 -2 q3 8 6 -1`} fill="none" stroke="#3b241c" strokeWidth="1.3" />
        return <path className="sk-drop" style={style} key={i} d={`M${x - 7} ${y - 2} q7 -12 14 0 q-7 6 -14 0z`} fill="#fffaf0" stroke="#3b241c" strokeWidth="1.2" />
      })}
    </g>
  )
}

function Sketch({ s, c, flavourColor }) {
  const cx = 220
  const base = 300
  const g = s.guests
  const shape = s.shape || 'rond'
  const scale = shape === 'rond' ? (g <= 8 ? 0.8 : g <= 12 ? 0.92 : g <= 20 ? 1.04 : 1.1) : 1
  const label = shape === 'deux' ? c.shapeWord.deux : shape === 'rect' ? c.shapeWord.rect : c.sizes(g).split(' · ')[0]
  const cream = s.cream
  let body
  if (shape === 'rect') {
    const w = g > 18 ? 250 : 210
    const h = 70
    const d = 56
    body = (
      <g className="sk-body">
        <path className="sk-line" d={`M${cx - w / 2} ${base - h} l${d} -${d / 1.6} h${w} v${h} l-${d} ${d / 1.6} h-${w}z`} fill={cream} />
        <path className="sk-line" d={`M${cx - w / 2} ${base - h} h${w} v${h} M${cx + w / 2} ${base - h} l${d} -${d / 1.6}`} />
        <g transform={`translate(${d / 2},-${d / 3.2})`}>
          <Toppings kind={s.decor} cx={cx} cy={base - h - 8} rx={w / 2} ry={16} />
        </g>
        {s.message ? (
          <text key={s.message} className="sk-msg" x={cx + d / 2} y={base - h - 22} textAnchor="middle">
            {s.message}
          </text>
        ) : null}
      </g>
    )
  } else {
    const tiers = shape === 'deux' ? [{ rx: 140, h: 80 }, { rx: 90, h: 70 }] : [{ rx: 135, h: 100 }]
    let y = base
    body = (
      <g className="sk-cake" style={{ transform: `scale(${scale})` }}>
        {tiers.map((t, i) => {
          const ry = t.rx * 0.28
          const top = y - t.h
          const last = i === tiers.length - 1
          const out = (
            <g key={i}>
              <path className="sk-line sk-body" d={`M${cx - t.rx} ${top} v${t.h} a${t.rx} ${ry} 0 0 0 ${t.rx * 2} 0 v-${t.h}`} fill={cream} />
              <ellipse className="sk-line sk-body" cx={cx} cy={top} rx={t.rx} ry={ry} fill={cream} />
              <path d={`M${cx - t.rx + 8} ${y - t.h * 0.45} q${t.rx * 0.5} 12 ${t.rx} 0 t${t.rx - 16} 0`} fill="none" stroke="#3b241c" strokeWidth="1" opacity=".35" />
              {last ? <Toppings kind={s.decor} cx={cx} cy={top} rx={t.rx} ry={ry} /> : null}
              {last && s.message ? (
                <text key={s.message} className="sk-msg" x={cx} y={top + 7} textAnchor="middle" textLength={Math.min(t.rx * 1.5, s.message.length * 9.5)} lengthAdjust="spacingAndGlyphs">
                  {s.message}
                </text>
              ) : null}
            </g>
          )
          y = top
          return out
        })}
      </g>
    )
  }
  return (
    <svg viewBox="0 0 440 380" role="img" aria-label={`${s.occasion || ''} · ${c.people(g)} · ${label}`}>
      <ellipse className="sk-plate" cx={cx} cy={base + 8} rx="190" ry="26" />
      {body}
      <path className="sk-lead" d="M372 268 q30 -10 34 -52" />
      <text className="sk-note" x="404" y="206" textAnchor="end">
        {label}
      </text>
      <text className="sk-note" x="24" y="40">
        {s.occasion || '…'}
      </text>
      <text x="24" y="62" style={{ font: '13px var(--font-ui)', fill: 'var(--ink-soft)' }}>
        {c.people(g)}
      </text>
      {/* La coupe: the inside, sponge in the flavour's colour between two layers of cream. */}
      <g transform="translate(24 316)" aria-hidden="true">
        <rect width="54" height="10" rx="3" fill={flavourColor} stroke="#3b241c" strokeWidth="1" />
        <rect y="12" width="54" height="6" rx="3" fill={cream} stroke="#3b241c" strokeWidth="1" />
        <rect y="20" width="54" height="10" rx="3" fill={flavourColor} stroke="#3b241c" strokeWidth="1" />
      </g>
    </svg>
  )
}

export function CakeAtelier({ locale = 'fr' }) {
  const c = COPY[locale] || COPY.fr
  const total = c.steps.length
  const [live, setLive] = useState(false)
  const [step, setStep] = useState(0)
  const [done, setDone] = useState(false)
  const [rain, setRain] = useState(0)
  const [s, setS] = useState({ occasion: '', otherOpen: false, guests: 10, shape: 'rond', flavour: '', decor: 'framboises', cream: c.creams[0][0], message: '' })
  const root = useRef(null)
  const heading = useRef(null)

  const section = () => root.current?.closest('.order-request')
  const field = (name) => section()?.querySelector(`#f-${name}`)
  const write = (name, value) => {
    const el = field(name)
    if (!el) return
    el.value = value
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }

  // Turn on only with a fresh form: errors sent back by the server keep the plain form, so each one stays in view.
  useEffect(() => {
    const sec = section()
    if (!sec || sec.querySelector('.form-hint-again')) return
    const pre = {
      occasion: field('occasion')?.value || '',
      guests: clampGuests(field('guests')?.value || 10),
      message: field('cakeMessage')?.value || '',
    }
    setS((old) => ({ ...old, ...pre }))
    sec.dataset.atelier = 'on'
    sec.dataset.step = 'play'
    setLive(true)
    return () => {
      delete sec.dataset.atelier
      delete sec.dataset.step
    }
  }, [])

  useEffect(() => {
    if (live && heading.current && step > 0) heading.current.focus({ preventScroll: false })
  }, [step, live])

  const flavourColor = useMemo(() => (c.flavours.find((f) => f[0] === s.flavour) || c.flavours[4])[2], [s.flavour, c])
  if (!live) return null

  const set = (patch) => setS((old) => ({ ...old, ...patch }))
  const pick = (patch, el) => {
    set(patch)
    burst(el)
  }
  const canNext = step === 0 ? s.occasion.trim().length > 0 : true
  const go = (n, el) => {
    burst(el)
    setStep(Math.max(0, Math.min(total - 1, n)))
  }
  const finish = (el) => {
    const flavourName = (c.flavours.find((f) => f[0] === s.flavour) || [null, ''])[1]
    write('occasion', s.occasion.trim())
    write('guests', String(s.guests))
    write('flavour', s.flavour && s.flavour !== 'surprise' ? flavourName : flavourName || '')
    write('cakeMessage', s.message)
    const details = field('details')
    if (details) {
      const line = c.detailsLine({ shape: c.shapeWord[s.shape], decor: (c.decors.find((d) => d[0] === s.decor) || ['', ''])[1].toLowerCase(), cream: (c.creams.find((x) => x[0] === s.cream) || ['', ''])[1].toLowerCase() })
      const rest = details.value
        .split('\n')
        .filter((l) => !l.startsWith(c.detailsLine({ shape: '', decor: '', cream: '' }).split(':')[0]))
        .join('\n')
        .trim()
      details.value = [line, rest].filter(Boolean).join('\n')
    }
    burst(el)
    try {
      navigator.vibrate?.([10, 40, 10])
    } catch {}
    setRain((r) => r + 1)
    setDone(true)
  }
  const toForm = () => {
    const sec = section()
    if (sec) sec.dataset.step = 'form'
    requestAnimationFrame(() => {
      const date = field('eventDate')
      date?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' })
      date?.focus({ preventScroll: true })
    })
  }
  const plain = () => {
    const sec = section()
    if (sec) {
      delete sec.dataset.atelier
      delete sec.dataset.step
    }
    setLive(false)
  }
  const edit = () => {
    const sec = section()
    if (sec) sec.dataset.step = 'play'
    setDone(false)
    setStep(0)
  }

  const cur = c.steps[step]
  const lit = done ? total : step

  return (
    <div className="atelier" ref={root}>
      <div className="atelier-stage">
        <div className="atelier-candles" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={`atelier-candle ${i < lit ? 'is-lit' : ''}`} />
          ))}
        </div>
        <Sketch s={s} c={c} flavourColor={flavourColor} />
        <div className="atelier-caption">
          <span>{c.sketchCaption}</span>
          <span>{c.sizes(s.guests)}</span>
        </div>
        {rain > 0 && (
          <div className="atelier-sprinkles" key={rain} aria-hidden="true">
            {Array.from({ length: 36 }, (_, i) => (
              <i key={i} style={{ '--x': `${(i * 37) % 100}%`, '--c': SPRINKLE[i % SPRINKLE.length], '--dx': `${((i * 13) % 60) - 30}px`, '--r': `${180 + ((i * 47) % 360)}deg`, '--delay': `${(i % 9) * 0.06}s`, '--d': `${1.2 + (i % 5) * 0.12}s` }} />
            ))}
          </div>
        )}
      </div>

      <div className="atelier-play" aria-live="polite">
        {done ? (
          <div className="atelier-screen atelier-done">
            <p className="atelier-level">{c.title}</p>
            <h3 ref={heading} tabIndex={-1}>
              {c.doneTitle}
            </h3>
            <div className="atelier-recap">
              <strong>{s.occasion}</strong> · {c.people(s.guests)} · {c.shapeWord[s.shape]} · {(c.decors.find((d) => d[0] === s.decor) || ['', ''])[1]}
              {s.message ? ` · « ${s.message} »` : ''}
            </div>
            <p>{c.doneText}</p>
            <div className="atelier-nav">
              <button type="button" className="btn btn-primary" onClick={toForm}>
                {c.toForm}
              </button>
              <button type="button" className="btn btn-quiet" onClick={edit}>
                {c.edit}
              </button>
            </div>
          </div>
        ) : (
          <div className="atelier-screen" key={step}>
            <p className="atelier-level">{c.level(step + 1, total)}</p>
            <h3 ref={heading} tabIndex={-1}>
              {cur.q}
            </h3>
            {cur.hint ? <p className="atelier-note">{cur.hint}</p> : null}

            {step === 0 && (
              <div className="atelier-tiles">
                {c.occasions.map(([name, hint]) => (
                  <button type="button" key={name} className="atelier-tile" aria-pressed={s.occasion === name && !s.otherOpen} onClick={(e) => pick({ occasion: name, otherOpen: false }, e.currentTarget)}>
                    {name}
                    <small>{hint}</small>
                  </button>
                ))}
                <button type="button" className="atelier-tile" aria-pressed={s.otherOpen} onClick={(e) => pick({ otherOpen: true, occasion: '' }, e.currentTarget)}>
                  {c.other}
                </button>
                {s.otherOpen && (
                  <label style={{ gridColumn: '1 / -1' }}>
                    <span className="atelier-note">{c.otherLabel}</span>
                    <input className="atelier-text" maxLength={80} value={s.occasion} onChange={(e) => set({ occasion: e.target.value })} autoFocus />
                  </label>
                )}
              </div>
            )}

            {step === 1 && (
              <div>
                <div className="atelier-count">
                  <button type="button" aria-label="−1" onClick={() => set({ guests: clampGuests(s.guests - 1) })}>
                    −
                  </button>
                  <output aria-live="polite">{s.guests}</output>
                  <button type="button" aria-label="+1" onClick={() => set({ guests: clampGuests(s.guests + 1) })}>
                    +
                  </button>
                </div>
                <input className="atelier-range" type="range" min="4" max="60" value={Math.min(60, s.guests)} aria-label={cur.q} onChange={(e) => set({ guests: clampGuests(e.target.value), shape: Number(e.target.value) >= 25 && s.shape === 'rond' ? 'deux' : s.shape })} />
                <p className="atelier-note">{c.sizes(s.guests)}</p>
              </div>
            )}

            {step === 2 && (
              <div className="atelier-tiles">
                {c.shapes.map(([id, name, hint]) => (
                  <button type="button" key={id} className="atelier-tile" aria-pressed={s.shape === id} onClick={(e) => pick({ shape: id }, e.currentTarget)}>
                    {name}
                    {hint ? <small>{hint}</small> : null}
                  </button>
                ))}
              </div>
            )}

            {step === 3 && (
              <div className="atelier-tiles">
                {c.flavours.map(([id, name, color]) => (
                  <button type="button" key={id} className="atelier-tile" aria-pressed={s.flavour === id} onClick={(e) => pick({ flavour: id }, e.currentTarget)}>
                    <span className="atelier-swatch" style={{ background: color }} aria-hidden="true" />
                    {name}
                  </button>
                ))}
              </div>
            )}

            {step === 4 && (
              <>
                <div className="atelier-tiles">
                  {c.decors.map(([id, name]) => (
                    <button type="button" key={id} className="atelier-tile" aria-pressed={s.decor === id} onClick={(e) => pick({ decor: id }, e.currentTarget)}>
                      {name}
                    </button>
                  ))}
                </div>
                <div className="atelier-tiles" style={{ marginTop: '0.8rem' }}>
                  {c.creams.map(([hex, name]) => (
                    <button type="button" key={hex} className="atelier-tile" aria-pressed={s.cream === hex} onClick={(e) => pick({ cream: hex }, e.currentTarget)}>
                      <span className="atelier-swatch" style={{ background: hex }} aria-hidden="true" />
                      {name}
                    </button>
                  ))}
                </div>
              </>
            )}

            {step === 5 && (
              <label>
                <span className="atelier-note">{c.messageLabel}</span>
                <input className="atelier-text" maxLength={60} value={s.message} onChange={(e) => set({ message: e.target.value })} />
              </label>
            )}

            <div className="atelier-nav">
              {step > 0 && (
                <button type="button" className="btn btn-quiet" onClick={(e) => go(step - 1, e.currentTarget)}>
                  {c.back}
                </button>
              )}
              {step < total - 1 ? (
                <button type="button" className="btn btn-primary" disabled={!canNext} onClick={(e) => go(step + 1, e.currentTarget)}>
                  {c.next}
                </button>
              ) : (
                <button type="button" className="btn btn-primary" onClick={(e) => finish(e.currentTarget)}>
                  {c.finish}
                </button>
              )}
              <button type="button" className="btn-text" onClick={plain}>
                {c.plainForm}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
