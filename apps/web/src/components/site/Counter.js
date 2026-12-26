// « Le comptoir » (home, under the hero): a row of drawn pastries that slides along its counter as the page scrolls, one
// way down, the other way up (scroll.css: animation-timeline, no script). Decorative and aria-hidden: kinds of things a
// pastry shop makes, never a list of what is on sale today. Without support, or with reduced motion, it stands still.
// Drawn here in the site's own inks, a few hundred bytes each.
const LINE = { stroke: 'var(--ink)', strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' }
const BAKED = '#e3ae72'
const BAKED_DARK = '#c98d4f'

const PIECES = {
  croissant: {
    box: '0 0 120 74',
    h: 0.74,
    art: (
      <>
        <path d="M8 60C4 36 26 8 60 8s56 28 52 52c-1 9-15 9-19-1-5-12-17-17-33-17s-28 5-33 17c-4 10-18 10-19 1Z" fill={BAKED} {...LINE} />
        <path d="M29 20c-2 12 0 21-1 34M46 10c-3 13-2 22 0 33M74 10c3 13 2 22 0 33M91 20c2 12 0 21 1 34" fill="none" {...LINE} strokeWidth="1.8" />
        <path d="M54 16c7-2 13-2 18 1" fill="none" stroke="#fff3dd" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      </>
    ),
  },
  macaron: {
    box: '0 0 78 62',
    h: 0.6,
    art: (
      <>
        <path d="M5 40h68c0 13-14 19-34 19S5 53 5 40Z" fill="var(--rose)" {...LINE} />
        <path d="M8 31h62c4 4 4 7 0 10H8c-4-3-4-6 0-10Z" fill="var(--paper-raised)" {...LINE} />
        <path d="M5 30C5 12 19 3 39 3s34 9 34 27c-5 4-10-1-15 1s-9 1-13 0-9 1-14 0-9 1-13-1-9 3-13 0Z" fill="var(--rose)" {...LINE} />
        <path d="M19 15c5-4 11-6 18-6" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".6" />
      </>
    ),
  },
  eclair: {
    box: '0 0 132 52',
    h: 0.5,
    art: (
      <>
        <rect x="4" y="16" width="124" height="32" rx="16" fill={BAKED} {...LINE} />
        <path d="M8 24C8 10 20 4 34 4h64c14 0 26 6 26 20 0 8-9 9-14 4s-10-3-15 1-11 2-15-1-11-3-16 1-11 3-16 0-10-4-15 0-11 6-15 2-15 1-15-7Z" fill="var(--ink)" {...LINE} />
        <path d="M30 11h44" stroke="var(--caramel)" strokeWidth="3" strokeLinecap="round" />
        <circle cx="86" cy="12" r="2.6" fill="var(--dore)" />
        <circle cx="98" cy="13" r="2.6" fill="var(--dore)" />
      </>
    ),
  },
  cupcake: {
    box: '0 0 78 98',
    h: 1,
    art: (
      <>
        <path d="M13 56h52l-7 38H20Z" fill="var(--paper-blush)" {...LINE} />
        <path d="M26 57l3 36M39 57v36M52 57l-3 36" stroke="var(--rose)" strokeWidth="3" strokeLinecap="round" />
        <path d="M8 56c-6-12 6-18 11-18-2-11 9-15 14-14 0-9 13-10 14-1 8-1 14 6 11 15 10 1 17 9 12 18-15 6-47 6-62 0Z" fill="var(--paper-raised)" {...LINE} />
        <path d="M20 40c12 5 27 4 38-2M34 25c6 3 11 2 15 0" fill="none" stroke="var(--caramel)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="40" cy="13" r="8" fill="var(--ink-link)" {...LINE} />
        <path d="M41 6c2-4 6-5 10-4" fill="none" {...LINE} />
      </>
    ),
  },
  slice: {
    box: '0 0 118 84',
    h: 0.84,
    art: (
      <>
        <path d="M6 34 88 12c14 2 22 10 24 22v44H6Z" fill="#f3dcae" {...LINE} />
        <path d="M6 34h106v12H6ZM6 58h106v7H6Z" fill="var(--paper-raised)" {...LINE} strokeWidth="1.8" />
        <path d="M6 34 88 12c14 2 22 10 24 22Z" fill="var(--rose)" {...LINE} />
        <path d="M66 12c2-9 14-11 18-2 4 7-3 14-10 14S64 19 66 12Z" fill="var(--ink-link)" {...LINE} />
      </>
    ),
  },
  coffee: {
    box: '0 0 108 96',
    h: 0.92,
    art: (
      <>
        <path className="counter-steam" d="M36 30c-7-9 7-13 0-24M52 30c-7-9 7-13 0-24" fill="none" stroke="var(--caramel)" strokeWidth="3" strokeLinecap="round" />
        <path d="M76 46c24-6 26 26-2 24" fill="none" {...LINE} strokeWidth="5" />
        <path d="M10 38h68c0 28-8 44-34 44S10 66 10 38Z" fill="var(--paper-raised)" {...LINE} />
        <path d="M14 40h60c0 5-3 8-3 8H17s-3-3-3-8Z" fill="var(--ink-accent)" />
        <ellipse cx="44" cy="88" rx="40" ry="5" fill="var(--paper-sunk)" {...LINE} />
      </>
    ),
  },
  baguette: {
    box: '0 0 172 44',
    h: 0.44,
    art: (
      <>
        <path d="M4 30C6 14 30 6 88 5s80 6 80 18-26 18-82 18S2 42 4 30Z" fill={BAKED} {...LINE} />
        <path d="M34 28c4-8 10-12 18-14M64 28c4-9 10-14 18-16M94 28c4-9 10-14 18-16M124 27c4-8 9-12 16-13" fill="none" stroke="#fff3dd" strokeWidth="5" strokeLinecap="round" />
        <path d="M34 28c4-8 10-12 18-14M64 28c4-9 10-14 18-16M94 28c4-9 10-14 18-16M124 27c4-8 9-12 16-13" fill="none" stroke={BAKED_DARK} strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  tart: {
    box: '0 0 112 62',
    h: 0.62,
    art: (
      <>
        {[22, 40, 58, 76, 92].map((x, i) => (
          <circle key={x} cx={x} cy={i % 2 ? 15 : 19} r="11" fill={i % 2 ? '#5b5f8f' : 'var(--ink-link)'} {...LINE} />
        ))}
        <path d="M48 7c2-7 10-7 13-3-3 5-8 6-13 3Z" fill="var(--sauge)" {...LINE} strokeWidth="1.6" />
        <path d="M5 26h102l-12 31H17Z" fill={BAKED} {...LINE} />
        <path d="M5 26c6 7 11 7 17 0 6 7 11 7 17 0 6 7 11 7 17 0 6 7 11 7 17 0 6 7 11 7 17 0 6 7 12 7 17 0" fill={BAKED_DARK} {...LINE} strokeWidth="1.8" />
      </>
    ),
  },
  cake: {
    box: '0 0 132 122',
    h: 1.18,
    art: (
      <>
        <path d="M54 100h24l6 16H48Z" fill="var(--paper-raised)" {...LINE} />
        <path d="M6 92h120c-4 9-14 12-60 12S10 101 6 92Z" fill="var(--paper-raised)" {...LINE} />
        <path d="M22 44h88v48H22Z" fill="var(--paper-blush)" {...LINE} />
        <path d="M20 40c0-8 6-10 12-10h68c6 0 12 2 12 10 0 7-3 18-8 18s-6-9-11-9-5 20-11 20-6-18-12-18-5 9-11 9-6-11-11-11-6 16-11 16-6-14-9-14-8-4-8-11Z" fill="var(--ink)" {...LINE} />
        {[38, 66, 94].map((x) => (
          <circle key={x} cx={x} cy="22" r="8.5" fill="var(--ink-link)" {...LINE} />
        ))}
        <path d="M66 14c2-7 6-9 10-9" fill="none" {...LINE} />
      </>
    ),
  },
}

// Twice the row would be heavier than the walk it gives: eleven pieces are wider than any screen this site is read on.
const ROW = ['croissant', 'macaron', 'cake', 'baguette', 'cupcake', 'eclair', 'coffee', 'slice', 'tart', 'croissant', 'macaron', 'cupcake', 'baguette', 'cake']

export function Counter() {
  return (
    <div className="counter" aria-hidden="true">
      <div className="counter-track">
        {ROW.map((name, i) => (
          <svg key={i} className={`counter-piece counter-${name}`} viewBox={PIECES[name].box} style={{ '--h': PIECES[name].h, '--i': i }} focusable="false">
            {PIECES[name].art}
          </svg>
        ))}
      </div>
    </div>
  )
}
