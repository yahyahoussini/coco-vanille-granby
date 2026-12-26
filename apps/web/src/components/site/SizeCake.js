import { servings, sizeScale } from './offer'

// A size as a drawing: the cake seen from above, cut into its servings. Its surface follows the number of servings, so a
// cake for 12 looks twice as big as a cake for 6. Round, unless the size's own name says square or sheet.
// Decoration only (aria-hidden): the name, the servings and the price are always written beside it.
// Used by the product page: the choice of a size (AddToBox.js) and the table of sizes (Products.js).
const SHAPES = [
  [/carr|square|cuadrad/i, 'square'],
  [/plaque|sheet|slab|plancha/i, 'sheet'],
]
const shapeOf = (label = '') => SHAPES.find(([re]) => re.test(label))?.[1] || 'round'

const f = (n) => Number(n.toFixed(1))
// Past this many cuts the lines would fill the drawing.
const MOST_CUTS = 24

// The piped cream is a dotted line on the edge: round caps of no length, a whole number of them around the cake.
const piped = (length) => `0 ${(length / Math.round(length / 3.6)).toFixed(3)}`

function round(r, n) {
  const inner = r - 2
  const at = (k, d) => [f(24 + d * Math.sin((k / n) * 2 * Math.PI)), f(24 - d * Math.cos((k / n) * 2 * Math.PI))]
  const all = Array.from({ length: n }, (_, k) => k)
  return {
    biscuit: <circle className="sc-biscuit" cx="24" cy="24" r={f(r)} />,
    glaze: <circle className="sc-glaze" cx="24" cy="24" r={f(inner)} />,
    cream: <circle className="sc-cream" cx="24" cy="24" r={f(inner - 0.6)} strokeDasharray={piped(2 * Math.PI * f(inner - 0.6))} />,
    cuts: n > 1 ? all.map((k) => `M24 24L${at(k, inner - 2.4).join(' ')}`).join('') : '',
    berries: n > 1 && n <= 16 ? all.map((k) => `M${at(k + 0.5, (inner - 2) * 0.68).join(' ')}h0`).join('') : 'M24 24h0',
  }
}

function slab(w, h, n) {
  const cols = Math.max(1, Math.round(Math.sqrt((n * w) / h)))
  const rows = Math.max(1, Math.ceil(n / cols))
  const [x, y, iw, ih] = [24 - w / 2 + 2, 24 - h / 2 + 2, w - 4, h - 4]
  const line = { x: f(x + 0.6), y: f(y + 0.6), width: f(iw - 1.2), height: f(ih - 1.2) }
  const middle = (i, cells, from, size) => f(from + (size * (i + 0.5)) / cells)
  const cuts = [
    ...Array.from({ length: cols - 1 }, (_, i) => `M${f(x + (iw * (i + 1)) / cols)} ${f(y + 2.4)}v${f(ih - 4.8)}`),
    ...Array.from({ length: rows - 1 }, (_, i) => `M${f(x + 2.4)} ${f(y + (ih * (i + 1)) / rows)}h${f(iw - 4.8)}`),
  ].join('')
  return {
    biscuit: <rect className="sc-biscuit" x={f(24 - w / 2)} y={f(24 - h / 2)} width={f(w)} height={f(h)} rx="3.4" />,
    glaze: <rect className="sc-glaze" x={f(x)} y={f(y)} width={f(iw)} height={f(ih)} rx="2" />,
    cream: <rect className="sc-cream" {...line} strokeDasharray={piped(2 * (line.width + line.height))} />,
    cuts,
    // One strawberry per serving, as long as they stay apart.
    berries: Array.from({ length: cols * rows <= 16 ? cols * rows : 1 }, (_, i) => (cols * rows <= 16 ? `M${middle(i % cols, cols, x, iw)} ${middle(Math.floor(i / cols), rows, y, ih)}h0` : 'M24 24h0')).join(''),
  }
}

export function SizeCake({ variant, most }) {
  const n = Math.min(servings(variant) || 0, MOST_CUTS)
  const side = 46 * sizeScale(variant, most)
  const shape = shapeOf(variant?.label)
  const c = shape === 'square' ? slab(side * 0.9, side * 0.9, n) : shape === 'sheet' ? slab(side, side * 0.68, n) : round(side / 2, n)
  return (
    <svg className="size-cake" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      {c.biscuit}
      {c.glaze}
      {c.cuts && <path className="sc-cut" d={c.cuts} />}
      {c.cream}
      <path className="sc-berry" d={c.berries} />
    </svg>
  )
}
