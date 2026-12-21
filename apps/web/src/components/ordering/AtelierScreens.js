// The answers « l'atelier » (CakeAtelier.js) collects itself, one screen each: occasion, day, people, shape, flavour,
// decoration, message, allergy. Every answer is written into the real RequestForm by CakeAtelier; nothing here posts.

export const clampGuests = (n) => Math.max(1, Math.min(80, Math.round(Number(n) || 10)))

const isoDay = (iso) => new Date(`${iso}T12:00:00Z`)
const plusDays = (iso, n) => {
  const d = isoDay(iso)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export const daysBetween = (a, b) => Math.round((isoDay(b) - isoDay(a)) / 86400000)

const LOCALES = { fr: 'fr-CA', en: 'en-CA', es: 'es' }
export function dayLabel(iso, locale, short = false) {
  if (!iso) return ''
  const opts = short ? { weekday: 'short', day: 'numeric', month: 'short' } : { weekday: 'long', day: 'numeric', month: 'long' }
  return new Intl.DateTimeFormat(LOCALES[locale] || 'fr-CA', { ...opts, timeZone: 'UTC' }).format(isoDay(iso))
}

// The next Saturdays and Sundays from the first day the form accepts (its min, computed by the server in the shop's
// time zone): most cakes are for a weekend.
export function weekendDays(min, max, count = 4) {
  const out = []
  for (let i = 0; out.length < count && i < 30; i++) {
    const iso = plusDays(min, i)
    if (max && iso > max) break
    const wd = isoDay(iso).getUTCDay()
    if (wd === 6 || wd === 0) out.push(iso)
  }
  return out
}

const enterNext = (next) => (e) => {
  if (e.key === 'Enter') {
    e.preventDefault()
    next()
  }
}

function Tiles({ children }) {
  return <div className="atelier-tiles">{children}</div>
}

function Tile({ pressed, onPick, children }) {
  return (
    <button type="button" className="atelier-tile" aria-pressed={pressed} onClick={(e) => onPick(e.currentTarget)}>
      {children}
    </button>
  )
}

export function DesignStep({ id, s, c, set, pick, next, locale, bounds, question }) {
  if (id === 'occasion')
    return (
      <Tiles>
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
    const days = bounds.min ? weekendDays(bounds.min, bounds.max) : []
    const other = s.date && !days.includes(s.date)
    return (
      <div>
        <Tiles>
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
            {dayLabel(s.date, locale)} · {c.inDays(daysBetween(today, s.date))}
          </p>
        ) : null}
        {bounds.hint ? <p className="atelier-note">{bounds.hint}</p> : null}
      </div>
    )
  }

  if (id === 'guests')
    return (
      <div>
        <div className="atelier-count">
          <button type="button" aria-label="−1" onClick={() => set({ guests: clampGuests(s.guests - 1) })}>
            −
          </button>
          <output aria-live="polite" key={s.guests}>
            {s.guests}
          </output>
          <button type="button" aria-label="+1" onClick={() => set({ guests: clampGuests(s.guests + 1) })}>
            +
          </button>
        </div>
        <input className="atelier-range" type="range" min="4" max="60" value={Math.min(60, s.guests)} aria-label={question} onChange={(e) => set({ guests: clampGuests(e.target.value), shape: Number(e.target.value) >= 25 && s.shape === 'rond' ? 'deux' : s.shape })} />
        <p className="atelier-note">{c.sizes(s.guests)}</p>
      </div>
    )

  if (id === 'shape')
    return (
      <Tiles>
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
      <Tiles>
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
        <Tiles>
          {c.decors.map(([key, name]) => (
            <Tile key={key} pressed={s.decor === key} onPick={(el) => pick({ decor: key }, el)}>
              {name}
            </Tile>
          ))}
        </Tiles>
        <div style={{ marginTop: '0.8rem' }}>
          <Tiles>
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
        <input className="atelier-text" maxLength={60} value={s.message} onChange={(e) => set({ message: e.target.value })} onKeyDown={enterNext(next)} />
      </label>
    )

  if (id === 'allergy')
    return (
      <div>
        <Tiles>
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
