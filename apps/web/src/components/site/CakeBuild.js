// « Le gâteau qui se monte » (home, « Votre gâteau en trois étapes »): the cake goes up as the page scrolls. The sponge
// and the cream land one after the other, the chocolate runs down, the fruit drops on, the candle lights. Each piece
// carries its moment (--a → --b, from 0 to 1 of the walk); scroll.css ties them to the scroll, on the compositor.
// Decorative (aria-hidden): the three steps beside it say everything in words. Without support, with reduced motion or
// without JavaScript, the cake is simply there, finished.
const LINE = { stroke: 'var(--ink)', strokeWidth: 2.4, strokeLinejoin: 'round', strokeLinecap: 'round' }
const at = (a, b) => ({ '--a': a, '--b': b })

// One round of the cake seen from slightly above: its side, then its top.
function Round({ y, h, rx = 108, side, top }) {
  const ry = rx * 0.165
  return (
    <>
      <path d={`M${180 - rx} ${y}v${h}a${rx} ${ry} 0 0 0 ${rx * 2} 0v-${h}Z`} fill={side} {...LINE} />
      <ellipse cx="180" cy={y} rx={rx} ry={ry} fill={top} {...LINE} />
    </>
  )
}

// Small holes in the sponge, always at the same places (no random: the server and the browser draw the same cake).
const crumbs = (y, colour) =>
  [96, 122, 149, 171, 204, 226, 251, 268].map((x, i) => <ellipse key={x} cx={x} cy={y + 24 + ((i * 7) % 13) + 14 * Math.sqrt(1 - ((x - 180) / 108) ** 2)} rx="3.2" ry="1.8" fill={colour} opacity=".55" />)

function Rosette({ x, y }) {
  return <path d={`M${x - 15} ${y + 5}c-4-8 3-13 8-12 0-8 11-11 15-5 7-2 11 5 8 9 5 2 4 9-1 10-9 4-22 3-30-2Z`} fill="var(--paper-raised)" {...LINE} strokeWidth="2" />
}

function Strawberry({ x, y }) {
  return (
    <>
      <path d={`M${x} ${y + 14}c-11-7-15-17-10-23 5-5 15-5 20 0 5 6 1 16-10 23Z`} fill="#c4485c" {...LINE} strokeWidth="2" />
      <path d={`M${x - 8} ${y - 11}l4-5 4 4 4-4 4 5`} fill="var(--sauge)" {...LINE} strokeWidth="1.8" />
      <path d={`M${x - 4} ${y - 3}v2M${x + 4} ${y - 3}v2M${x} ${y + 3}v2`} stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    </>
  )
}

function Raspberry({ x, y }) {
  return [
    [-5, -3],
    [5, -3],
    [0, 3],
    [0, -8],
  ].map(([dx, dy]) => <circle key={`${dx}${dy}`} cx={x + dx} cy={y + dy} r="5.4" fill="var(--rose)" {...LINE} strokeWidth="1.8" />)
}

export function CakeBuild({ className = '' }) {
  return (
    <svg className={`cake-build ${className}`.trim()} viewBox="0 0 360 440" aria-hidden="true" focusable="false">
      {/* The stand waits from the start. */}
      <g>
        <path d="M164 380h32l10 34h-52Z" fill="var(--paper-sunk)" {...LINE} />
        <ellipse cx="180" cy="416" rx="58" ry="10" fill="var(--paper-raised)" {...LINE} />
        <path d="M32 366c0 14 60 26 148 26s148-12 148-26Z" fill="var(--paper-sunk)" {...LINE} />
        <ellipse cx="180" cy="364" rx="148" ry="24" fill="var(--paper-raised)" {...LINE} />
        <ellipse cx="180" cy="363" rx="126" ry="18" fill="none" stroke="var(--caramel)" strokeWidth="1.8" />
      </g>
      <g className="cb-fall" style={at(0, 0.12)}>
        <Round y={318} h={38} side="#8a5a3c" top="#9d6b4b" />
        {crumbs(318, '#5f3a24')}
      </g>
      <g className="cb-fall" style={at(0.1, 0.22)}>
        <Round y={302} h={16} rx={112} side="var(--paper-raised)" top="var(--paper-raised)" />
      </g>
      <g className="cb-fall" style={at(0.2, 0.32)}>
        <Round y={264} h={38} side="#e9b4bd" top="#f0c4cc" />
        {crumbs(264, '#c98492')}
      </g>
      <g className="cb-fall" style={at(0.3, 0.42)}>
        <Round y={248} h={16} rx={112} side="var(--paper-raised)" top="var(--paper-raised)" />
      </g>
      <g className="cb-fall" style={at(0.4, 0.52)}>
        <Round y={210} h={38} side="#f3dcae" top="#f7e6c4" />
        {crumbs(210, '#d3b06f')}
      </g>
      {/* The chocolate: first the top, then what runs down the side. */}
      <g className="cb-drip" style={at(0.52, 0.7)}>
        <path
          d="M70 204c0 16 2 34 12 34s9-14 16-13c7 0 4 40 15 40s8-31 17-31 8 21 17 21 8-17 17-17 6 46 18 46 9-45 18-46 8 22 17 22 8-25 17-26 6 34 16 34 8-36 15-38 7 10 12 8 4-20 4-34Z"
          fill="var(--paper-dark-raised)"
          {...LINE}
        />
      </g>
      <g className="cb-fall" style={at(0.48, 0.58)}>
        <ellipse cx="180" cy="204" rx="111" ry="18.5" fill="var(--paper-dark-raised)" {...LINE} />
        <path d="M112 200c18-8 40-11 62-11" fill="none" stroke="var(--caramel)" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      </g>
      {/* The candle stands behind the fruit. */}
      <g className="cb-fall" style={at(0.84, 0.92)}>
        <path d="M174 136h12v62h-12Z" fill="var(--paper-raised)" {...LINE} />
        <path d="M174 150l12-8M174 164l12-8M174 178l12-8M174 192l12-8" stroke="var(--rose)" strokeWidth="4" />
        <path d="M180 136v-8" {...LINE} />
      </g>
      <g className="cb-flame" style={at(0.93, 1)}>
        <circle cx="180" cy="114" r="26" fill="#ffe9ae" opacity=".28" />
        <path d="M180 92c9 11 12 17 12 23 0 8-5 13-12 13s-12-5-12-13c0-6 3-12 12-23Z" fill="#f3c25c" {...LINE} strokeWidth="2" />
        <path d="M180 106c4 6 5 8 5 11 0 4-2 6-5 6s-5-2-5-6c0-3 1-5 5-11Z" fill="#fff4d2" />
      </g>
      {[
        [100, 204, 0.68],
        [262, 204, 0.7],
        [138, 211, 0.72],
        [224, 211, 0.74],
        [181, 214, 0.76],
      ].map(([x, y, a]) => (
        <g className="cb-fall" key={x} style={at(a, +(a + 0.07).toFixed(2))}>
          <Rosette x={x} y={y - 6} />
        </g>
      ))}
      {[
        [138, 192, 0.78, Strawberry],
        [226, 192, 0.8, Strawberry],
        [100, 190, 0.82, Raspberry],
        [264, 190, 0.83, Raspberry],
        [182, 196, 0.85, Raspberry],
      ].map(([x, y, a, Fruit]) => (
        <g className="cb-fall" key={x} style={at(a, +(a + 0.08).toFixed(2))}>
          <Fruit x={x} y={y} />
        </g>
      ))}
    </svg>
  )
}
