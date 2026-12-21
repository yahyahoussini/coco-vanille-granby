// The home hero's moving background (decorative, aria-hidden, no script): two soft blobs of the shop's papers whose
// edges breathe, and pieces of what goes into the cakes (raspberries, a strawberry, cream, chocolate, a vanilla pod,
// coconut, gold pearls) floating around the stage, then scattering as the page scrolls. Drawn here in the site's own
// inks; styles and motion in motion.css (« 6. The hero »). Without CSS animations they simply sit still.

const PIECES = [
  ['raspberry', { '--x': '4%', '--y': '14%', '--s': 1, '--r': '-12deg', '--sx': '-60px', '--sy': '-90px', '--dur': '5.2s' }],
  ['cream', { '--x': '78%', '--y': '4%', '--s': 1.1, '--r': '8deg', '--sx': '70px', '--sy': '-120px', '--dur': '6.1s' }],
  ['chocolate', { '--x': '90%', '--y': '46%', '--s': 1, '--r': '24deg', '--sx': '110px', '--sy': '-30px', '--dur': '4.6s' }],
  ['strawberry', { '--x': '-2%', '--y': '62%', '--s': 1.15, '--r': '-20deg', '--sx': '-110px', '--sy': '40px', '--dur': '5.6s' }],
  ['pearl', { '--x': '62%', '--y': '88%', '--s': 0.8, '--r': '0deg', '--sx': '40px', '--sy': '120px', '--dur': '3.8s' }],
  ['vanilla', { '--x': '24%', '--y': '92%', '--s': 1, '--r': '-34deg', '--sx': '-50px', '--sy': '140px', '--dur': '6.4s' }],
  ['coconut', { '--x': '30%', '--y': '-2%', '--s': 0.9, '--r': '16deg', '--sx': '-30px', '--sy': '-150px', '--dur': '5s' }],
  ['raspberry', { '--x': '96%', '--y': '80%', '--s': 0.75, '--r': '30deg', '--sx': '90px', '--sy': '100px', '--dur': '4.2s' }],
]

function Piece({ kind }) {
  const stroke = { stroke: 'var(--ink)', strokeWidth: 1.3, strokeLinejoin: 'round', strokeLinecap: 'round' }
  if (kind === 'raspberry')
    return (
      <svg viewBox="0 0 40 44">
        {[
          [14, 16],
          [26, 16],
          [20, 24],
          [10, 26],
          [30, 26],
          [15, 34],
          [25, 34],
          [20, 12],
        ].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="6.5" fill="var(--rose)" {...stroke} />
        ))}
        <path d="M14 7 q6 -6 12 0 M20 3 v6" fill="none" stroke="var(--ink-sauge)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    )
  if (kind === 'strawberry')
    return (
      <svg viewBox="0 0 44 48">
        <path d="M22 46 C6 34 2 20 8 13 C14 7 30 7 36 13 C42 20 38 34 22 46Z" fill="var(--rose-logo)" {...stroke} />
        <path d="M22 44 C14 34 12 24 16 17 C19 13 25 13 28 17 C32 24 30 34 22 44Z" fill="var(--paper-blush)" opacity=".75" />
        <path d="M12 11 l4 -7 l6 5 l6 -5 l4 7" fill="var(--pistache)" {...stroke} />
      </svg>
    )
  if (kind === 'cream')
    return (
      <svg viewBox="0 0 52 44">
        <path d="M6 38 q-4 -10 8 -12 q-4 -12 12 -12 q2 -10 12 -6 q-6 6 2 10 q12 2 8 12 q8 4 2 8z" fill="var(--paper-raised)" {...stroke} />
        <path d="M16 30 q10 4 22 -2 M20 22 q8 2 14 -2" fill="none" stroke="var(--line)" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    )
  if (kind === 'chocolate')
    return (
      <svg viewBox="0 0 46 40">
        <path d="M4 12 L30 4 L42 26 L14 36Z" fill="var(--ink)" {...stroke} />
        <path d="M17 9 L24 30 M10 20 L36 14" stroke="var(--paper-dark-raised)" strokeWidth="1.4" />
        <path d="M8 13 L29 7" stroke="var(--ink-accent)" strokeWidth="1.4" opacity=".7" />
      </svg>
    )
  if (kind === 'vanilla')
    return (
      <svg viewBox="0 0 70 24">
        <path d="M4 16 C20 4 46 2 66 8 C50 14 24 20 4 16Z" fill="var(--ink-accent)" {...stroke} />
        <path d="M10 14 C26 8 44 6 60 8" fill="none" stroke="var(--caramel)" strokeWidth="1.2" strokeDasharray="2 3" />
      </svg>
    )
  if (kind === 'coconut')
    return (
      <svg viewBox="0 0 44 30">
        <path d="M4 22 C10 6 34 4 40 14 C30 12 16 16 4 22Z" fill="var(--paper-raised)" {...stroke} />
        <path d="M4 22 C16 18 30 14 40 14 L40 18 C30 18 16 22 6 26Z" fill="var(--ink-accent)" {...stroke} />
      </svg>
    )
  return (
    <svg viewBox="0 0 30 30">
      <circle cx="15" cy="15" r="11" fill="var(--dore)" {...stroke} />
      <circle cx="11" cy="11" r="3" fill="var(--paper-raised)" opacity=".8" />
    </svg>
  )
}

export function HeroBlobs() {
  return (
    <div className="hero-blobs" aria-hidden="true">
      <span className="hero-blob hero-blob-a" />
      <span className="hero-blob hero-blob-b" />
    </div>
  )
}

export function HeroFlavours() {
  return (
    <div className="hero-flavours" aria-hidden="true">
      {PIECES.map(([kind, style], i) => (
        <span key={i} className={`flavour flavour-${kind}`} style={{ ...style, '--i': i }}>
          <span className="flavour-bob">
            <Piece kind={kind} />
          </span>
        </span>
      ))}
    </div>
  )
}
