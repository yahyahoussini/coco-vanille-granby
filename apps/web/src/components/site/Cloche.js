// The drawn dome of an empty « vitrine du jour » (home): it lifts as the section comes into view (visual.css). Decorative.
const LINE = { stroke: 'var(--ink)', strokeWidth: 2.2, strokeLinejoin: 'round', strokeLinecap: 'round' }

export function Cloche() {
  return (
    <svg className="cloche" viewBox="0 0 120 104" aria-hidden="true" focusable="false">
      <path d="M52 84h16l5 12H47Z" fill="var(--paper-raised)" {...LINE} />
      <path d="M8 74h104c-4 9-16 12-52 12S12 83 8 74Z" fill="var(--paper-raised)" {...LINE} />
      {/* What waits under it: a croissant. */}
      <path d="M36 72c-3-15 9-27 24-27s27 12 24 27c-1 5-8 4-10 0-2-6-7-8-14-8s-12 2-14 8c-2 4-9 5-10 0Z" fill="#e3ae72" {...LINE} />
      <path d="M46 52c-1 6 0 10 1 14M56 46c-1 7-1 12 0 18M66 46c1 7 1 12 0 18M75 52c1 6 0 10-1 14" fill="none" {...LINE} strokeWidth="1.6" />
      <g className="cloche-dome">
        <path d="M16 72c0-28 18-48 44-48s44 20 44 48Z" fill="rgb(255 255 255 / 0.42)" {...LINE} />
        <path d="M28 58c3-12 11-20 21-23" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        <circle cx="60" cy="17" r="6.5" fill="var(--rose)" {...LINE} />
      </g>
    </svg>
  )
}
