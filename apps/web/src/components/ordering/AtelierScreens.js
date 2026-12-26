// The answers « l'atelier » (CakeAtelier.js) collects itself, one screen each: occasion, day, people, shape, flavour,
// decoration, message, allergy. Every answer is written into the real RequestForm by CakeAtelier; nothing here posts.

// Up to the request form's own limit (lib/ordering/requests.js REQUEST_LIMITS.guestsMax).
export const clampGuests = (n) => Math.max(1, Math.min(500, Math.round(Number(n) || 10)))

const isoDay = (iso) => new Date(`${iso}T12:00:00Z`)
const plusDays = (iso, n) => {
  const d = isoDay(iso)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export const daysBetween = (a, b) => Math.round((isoDay(b) - isoDay(a)) / 86400000)

// `closed`: weekday numbers (0 = Sunday), from the form's date field.
export const isClosed = (iso, closed = []) => Boolean(iso) && closed.includes(isoDay(iso).getUTCDay())

const LOCALES = { fr: 'fr-CA', en: 'en-CA', es: 'es' }
export function dayLabel(iso, locale, short = false) {
  if (!iso) return ''
  const opts = short ? { weekday: 'short', day: 'numeric', month: 'short' } : { weekday: 'long', day: 'numeric', month: 'long' }
  return new Intl.DateTimeFormat(LOCALES[locale] || 'fr-CA', { ...opts, timeZone: 'UTC' }).format(isoDay(iso))
}

// The next Saturdays and Sundays from the first day the form accepts (its min, computed by the server in the shop's
// time zone): most cakes are for a weekend.
export function weekendDays(min, max, count = 4, closed = []) {
  const out = []
  for (let i = 0; out.length < count && i < 30; i++) {
    const iso = plusDays(min, i)
    if (max && iso > max) break
    const wd = isoDay(iso).getUTCDay()
    if ((wd === 6 || wd === 0) && !closed.includes(wd)) out.push(iso)
  }
  return out
}

const enterNext = (next) => (e) => {
  if (e.key === 'Enter') {
    e.preventDefault()
    next()
  }
}

// One choice in a group: read as radio buttons (one checked), the arrow keys move between them.
function Tiles({ label, children }) {
  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!step) return
    const all = [...e.currentTarget.querySelectorAll('[role="radio"]')]
    const at = all.indexOf(document.activeElement)
    if (at < 0) return
    e.preventDefault()
    all[(at + step + all.length) % all.length].focus()
  }
  return (
    <div className="atelier-tiles" role="radiogroup" aria-label={label} onKeyDown={onKeyDown}>
      {children}
    </div>
  )
}

function Tile({ pressed, onPick, children }) {
  return (
    <button type="button" className="atelier-tile" role="radio" aria-checked={Boolean(pressed)} onClick={(e) => onPick(e.currentTarget)}>
      {children}
    </button>
  )
}

export function DesignStep({ id, s, c, set, pick, next, locale, bounds, question }) {
  if (id === 'occasion')
    return (
      <Tiles label={question}>
        {c.occasions.map(([name, hint]) => (
          <Tile key={name} pressed={s.occasion === name && !s.otherOpen} onPick={(el) => pick({ occasion: name, otherOpen: false }, el)}>
            {name}
            <small>{hint}</small>
          </Tile>
        ))}
        <Tile pressed={s.otherOpen} onPick={(el) => pick({ otherOpen: true, occasion: '' }, el)}>
          {c.other}
        </Tile>
        {s.otherOpen && (
          <label style={{ gridColumn: '1 / -1' }}>
            <span className="atelier-note">{c.otherLabel}</span>
            <input className="atelier-text" maxLength={80} value={s.occasion} onChange={(e) => set({ occasion: e.target.value })} onKeyDown={enterNext(next)} autoFocus />
          </label>
        )}
      </Tiles>
    )

  if (id === 'date') {
    const today = bounds.min ? plusDays(bounds.min, -1) : null
    const days = bounds.min ? weekendDays(bounds.min, bounds.max, 4, bounds.closed) : []
    const other = s.date && !days.includes(s.date)
    return (
      <div>
        <Tiles label={question}>
          {days.map((iso) => (
            <Tile key={iso} pressed={s.date === iso} onPick={(el) => pick({ date: iso }, el)}>
              <span className="atelier-day">{dayLabel(iso, locale)}</span>
              {today ? <small>{c.inDays(daysBetween(today, iso))}</small> : null}
            </Tile>
          ))}
        </Tiles>
        <label className={`atelier-other-date${other ? ' is-picked' : ''}`}>
          <span className="atelier-note">{c.otherDate}</span>
          <input className="atelier-text" type="date" min={bounds.min || undefined} max={bounds.max || undefined} value={s.date} onChange={(e) => set({ date: e.target.value })} onKeyDown={enterNext(next)} />
        </label>
        {s.date && today ? (
          <p className="atelier-chosen" key={s.date}>
            {dayLabel(s.date, locale)} · {isClosed(s.date, bounds.closed) ? c.closedDay : c.inDays(daysBetween(today, s.date))}
          </p>
        ) : null}
        {bounds.hint ? <p className="atelier-note">{bounds.hint}</p> : null}
      </div>
    )
  }

  if (id === 'guests') {
    // The three controls share one rule: from about 25 people a round cake becomes two tiers (still changeable).
    const setGuests = (n) => {
      const g = clampGuests(n)
      set({ guests: g, shape: g >= 25 && s.shape === 'rond' ? 'deux' : s.shape })
    }
    return (
      <div>
        <div className="atelier-count">
          <button type="button" aria-label={c.fewer} onClick={() => setGuests(s.guests - 1)}>
            −
          </button>
          <input className="atelier-count-n" type="number" inputMode="numeric" min="1" max="500" value={s.guests} aria-label={question} onChange={(e) => e.target.value && setGuests(e.target.value)} />
          <button type="button" aria-label={c.more} onClick={() => setGuests(s.guests + 1)}>
            +
          </button>
        </div>
        <input className="atelier-range" type="range" min="4" max="60" value={Math.min(60, s.guests)} aria-hidden="true" tabIndex={-1} onChange={(e) => setGuests(e.target.value)} />
        <p className="atelier-note">{c.sizes(s.guests)}</p>
      </div>
    )
  }

  if (id === 'shape')
    return (
      <Tiles label={question}>
        {c.shapes.map(([key, name, hint]) => (
          <Tile key={key} pressed={s.shape === key} onPick={(el) => pick({ shape: key }, el)}>
            {name}
            {hint ? <small>{hint}</small> : null}
          </Tile>
        ))}
      </Tiles>
    )

  if (id === 'flavour')
    return (
      <Tiles label={question}>
        {c.flavours.map(([key, name, color]) => (
          <Tile key={key} pressed={s.flavour === key} onPick={(el) => pick({ flavour: key }, el)}>
            <span className="atelier-swatch" style={{ background: color }} aria-hidden="true" />
            {name}
          </Tile>
        ))}
      </Tiles>
    )

  if (id === 'decor')
    return (
      <>
        <Tiles label={question}>
          {c.decors.map(([key, name]) => (
            <Tile key={key} pressed={s.decor === key} onPick={(el) => pick({ decor: key }, el)}>
              {name}
            </Tile>
          ))}
        </Tiles>
        <p className="atelier-note atelier-sub">{c.creamLabel}</p>
        <div>
          <Tiles label={c.creamLabel}>
            {c.creams.map(([hex, name]) => (
              <Tile key={hex} pressed={s.cream === hex} onPick={(el) => pick({ cream: hex }, el)}>
                <span className="atelier-swatch" style={{ background: hex }} aria-hidden="true" />
                {name}
              </Tile>
            ))}
          </Tiles>
        </div>
      </>
    )

  if (id === 'message')
    return (
      <label>
        <span className="atelier-note">{c.messageLabel}</span>
        <input className="atelier-text" maxLength={bounds.messageMax} value={s.message} onChange={(e) => set({ message: e.target.value })} onKeyDown={enterNext(next)} />
      </label>
    )

  if (id === 'allergy')
    return (
      <div>
        <Tiles label={question}>
          <Tile pressed={s.allergy === false} onPick={(el) => pick({ allergy: false }, el)}>
            {c.allergyNo[0]}
            <small>{c.allergyNo[1]}</small>
          </Tile>
          <Tile pressed={s.allergy === true} onPick={(el) => pick({ allergy: true }, el)}>
            {c.allergyYes[0]}
            <small>{c.allergyYes[1]}</small>
          </Tile>
        </Tiles>
        {bounds.allergyHint ? <p className="atelier-note">{bounds.allergyHint}</p> : null}
      </div>
    )

  return null
}
