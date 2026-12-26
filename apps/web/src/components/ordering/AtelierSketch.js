// The pastry chef's sketch of « l'atelier » (CakeAtelier.js): the cake grows with the number of people, the fruit
// drops on, the message is piped, the pickup day hangs on a tag, and the box closes over it when the request leaves.
// Strokes and fills from the site's tokens (motion.css « L'atelier »); the few fruit colours are drawing colours.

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

export function Sketch({ s, c, flavourColor, dateLabel, boxed }) {
  const cx = 220
  const base = 300
  const g = s.guests
  const shape = s.shape || 'rond'
  const scale = shape === 'rond' ? (g <= 8 ? 0.8 : g <= 12 ? 0.92 : g <= 20 ? 1.04 : 1.1) : 1
  const label = shape === 'deux' ? c.shapeWord.deux : shape === 'rect' ? c.shapeWord.rect : c.sizeTag(g)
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
      {/* The size stands above the cake's far edge, whatever its shape, so it never crosses the drawing. */}
      <path className="sk-lead" d="M384 262 q30 -14 24 -98" />
      <text className="sk-note" x="432" y="154" textAnchor="end">
        {label}
      </text>
      <text className="sk-note" x="24" y="40">
        {s.occasion || '…'}
      </text>
      <text x="24" y="62" style={{ font: '13px var(--font-ui)', fill: 'var(--ink-soft)' }}>
        {c.people(g)}
      </text>
      {/* The pickup day on a little paper tag tied to the plate, once it is chosen. */}
      {dateLabel ? (
        <g className="sk-tag" key={dateLabel} aria-hidden="true">
          <path className="sk-lead" d="M388 314 q18 18 8 40" />
          <rect x="300" y="340" width="128" height="30" rx="6" fill="var(--paper-raised)" stroke="#3b241c" strokeWidth="1.2" />
          <circle cx="312" cy="355" r="3" fill="none" stroke="#3b241c" strokeWidth="1" />
          <text x="370" y="360" textAnchor="middle" style={{ font: 'italic 600 13px var(--font-display)', fill: 'var(--ink)' }}>
            {dateLabel}
          </text>
        </g>
      ) : null}
      {/* Sent: the box comes down over the cake and the ribbon is tied (data-sending on the section). */}
      {boxed ? (
        <g className="sk-box" aria-hidden="true">
          <rect x="60" y="96" width="320" height="222" rx="10" fill="var(--paper-raised)" stroke="#3b241c" strokeWidth="1.6" />
          <rect className="sk-ribbon-v" x="208" y="96" width="24" height="222" fill="var(--rose)" />
          <rect className="sk-ribbon-h" x="60" y="196" width="320" height="22" fill="var(--rose)" />
          <path className="sk-bow" d="M220 96 c-40 -44 -70 -6 -30 4 M220 96 c40 -44 70 -6 30 4" fill="none" stroke="var(--ink-rose)" strokeWidth="6" strokeLinecap="round" />
          <image href="/brand/logo-badge-96.webp" x="88" y="240" width="56" height="56" />
        </g>
      ) : null}
      {/* La coupe: the inside, sponge in the flavour's colour between two layers of cream. */}
      <g transform="translate(24 316)" aria-hidden="true">
        <rect width="54" height="10" rx="3" fill={flavourColor} stroke="#3b241c" strokeWidth="1" />
        <rect y="12" width="54" height="6" rx="3" fill={cream} stroke="#3b241c" strokeWidth="1" />
        <rect y="20" width="54" height="10" rx="3" fill={flavourColor} stroke="#3b241c" strokeWidth="1" />
      </g>
    </svg>
  )
}
