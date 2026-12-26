// The shop's own price list, sent by the owner (Rabii) on 2026-12-07 and passed on by the operator on 2026-12-23. Prices
// exactly as written there, before taxes. Used by the seed (fresh installs, launch-data.js) and by the migration
// 20261223_120000_owner_prices_and_hours (sites already live). Pure module (no imports): the unit tests read it.
// Not in the list, so left as they were: decorated, tiered, sheet and square cakes, the Basque cheesecake, the Yule logs,
// breads, viennoiseries and savoury food.

// « Gâteau 6 prs: 32$ … 12 prs: 63$ »: the classic cakes, by number of people.
export const CAKE_BY_PEOPLE = [
  { label: '6 personnes', en: '6 people', portionsMin: 6, portionsMax: 6, priceCents: 3200 },
  { label: '8 personnes', en: '8 people', portionsMin: 8, portionsMax: 8, priceCents: 4200 },
  { label: '10 personnes', en: '10 people', portionsMin: 10, portionsMax: 10, priceCents: 5200 },
  { label: '12 personnes', en: '12 people', portionsMin: 12, portionsMax: 12, priceCents: 6300 },
]

// The classic cakes of the site that take these prices (launch-data.js CLASSIC).
export const CLASSIC_CAKES = [
  'gateau-marbre-aux-amandes',
  'gateau-creme-et-copeaux-blancs',
  'gateau-croustillant-au-chocolat',
  'gateau-couronne-de-fraises',
  'gateau-red-velvet',
  'gateau-ganache-et-creme',
  'gateau-fraises-et-amandes-effilees',
  'gateau-aux-framboises',
  'shortcake-aux-fraises',
]

// Individual pastries and the platter. `slug` of a product already on the site, or a new product (title as the owner wrote
// it, with its usual spelling). No weight and no tax class were given: new ones stay « taxe à choisir » in Studio, so the
// price shows and online ordering waits for the owner's tax class (lib/ordering/tax.js).
const SHOP_TAIL = {
  fr: 'À la Pâtisserie Coco Vanille, à Granby, au comptoir du 3, rue Court.',
  en: 'At Pâtisserie Coco Vanille in Granby, at the counter, 3 rue Court.',
}
const piece = (slug, enSlug, title, en, priceCents, asWritten) => ({
  slug,
  enSlug,
  title,
  en,
  asWritten,
  priceCents,
  fr: `${title} : une pâtisserie individuelle. ${SHOP_TAIL.fr}`,
  enText: `${en}: an individual pastry. ${SHOP_TAIL.en}`,
})
export const PASTRIES = [
  piece('millefeuille', 'millefeuille', 'Millefeuille', 'Millefeuille', 550, 'Millefeuille: 5,50$'),
  piece('napoleon', 'napoleon', 'Napoléon', 'Napoléon', 550, 'Napoléon: 5,50'),
  piece('pointe-de-framboisier', 'framboisier-slice', 'Pointe de framboisier', 'Framboisier slice', 550, 'Pointe de framboisier: 5,50'),
  piece('shortcake-aux-fraises-individuel', 'individual-strawberry-shortcake', 'Shortcake aux fraises individuel', 'Individual strawberry shortcake', 575, 'Shortcakes aux fraises: 5,75$'),
  piece('foret-nouvelle', 'foret-nouvelle', 'Forêt nouvelle', 'Forêt nouvelle', 575, 'Forêt nouvelle: 5,75$'),
  piece('st-honore', 'st-honore', 'St-Honoré', 'St-Honoré', 575, 'St-honoré: 5,75$'),
  piece('eclair', 'eclair', 'Éclair', 'Éclair', 495, 'Éclair: 4,95$'),
  piece('roule-au-chocolat', 'chocolate-roll', 'Roulé au chocolat', 'Chocolate roll', 550, 'Roulé au chocolat: 5,50$'),
  piece('opera', 'opera', 'Opéra', 'Opéra', 595, 'Opéra: 5,95$'),
  piece('trois-mousses', 'three-mousse', '3 mousses', '3 mousses', 695, '3 mousses: 6,95$'),
  piece('kinder-bueno', 'kinder-bueno', 'Kinder Bueno', 'Kinder Bueno', 695, 'Kinder Bueno: 6,95$'),
  piece('ferrero', 'ferrero', 'Ferrero', 'Ferrero', 725, 'Ferrero: 7,25'),
  {
    slug: 'plateau-de-reception-48-pieces',
    enSlug: 'reception-platter-48-pieces',
    title: 'Plateau de réception 48 pièces',
    en: 'Reception platter, 48 pieces',
    asWritten: 'Plateau de réception 48 pièces: 99$',
    priceCents: 9900,
    variant: { label: '48 pièces', en: '48 pieces', portionsMin: 48, portionsMax: 48 },
    fr: `Un plateau de réception de 48 pièces. ${SHOP_TAIL.fr}`,
    enText: `A 48-piece reception platter. ${SHOP_TAIL.en}`,
  },
]

// One of them as the site stores it, French and English: the same for a site already live (migration) and a fresh install.
export function pastryRecord(p, category) {
  const { en, ...format } = { ...(p.variant || { label: 'À l’unité', en: 'Each', portionsMin: 1, portionsMax: 1 }), priceCents: p.priceCents }
  return {
    fr: { title: p.title, slug: p.slug, summary: p.fr, category, productionCategory: 'patisseries', variants: [format], taxClass: 'pending', leadTimeHours: 48, availability: 'instock', onlineOrderable: false, priceEstimated: false, priceOnRequest: false, _status: 'published' },
    en: { title: p.en, slug: p.enSlug, summary: p.enText, label: en },
  }
}

// The Paris-Brest already on the site: one individual price (« Paris Brest: 5,50$ »); the « à partager » format was an
// estimate and is not in the owner's list.
export const PARIS_BREST = { slug: 'paris-brest', variants: [{ label: 'Individuel', en: 'Individual', portionsMin: 1, portionsMax: 1, priceCents: 550, unitWeightGrams: 120 }] }

// Site answers that repeat these prices (lib/facts-proposals.js), with the owner's numbers. The range of the pastries goes
// up to 7,50 $: the Gâteau Royal and the kunafa verrine, on the site before this list at a price the shop has not checked
// yet (launch-data.js SHOP_PRODUCTS), hence « à titre indicatif ».
export const FACTS = {
  'prix-format': { fr: '32 $ pour 6 personnes, 42 $ pour 8, 52 $ pour 10 et 63 $ pour 12, avant taxes, pour un gâteau classique', en: '$32 for 6 people, $42 for 8, $52 for 10 and $63 for 12, before taxes, for a classic cake' },
  'prix-plus-petit': { fr: '32 $', en: '$32' },
  'portions-plus-petit': { fr: '6', en: '6' },
  'portions-format': { fr: 'pour 6, 8, 10 ou 12 personnes', en: 'for 6, 8, 10 or 12 people' },
  'prix-patisseries': { fr: '5,50 $ le Paris-Brest, avant taxes; à titre indicatif, les autres pâtisseries sucrées individuelles vont de 4,95 $ à 7,50 $', en: '$5.50 for the Paris-Brest, before taxes; as a guide, the other individual sweet pastries run from $4.95 to $7.50' },
}
