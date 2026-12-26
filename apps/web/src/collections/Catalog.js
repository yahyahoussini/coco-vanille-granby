import { anyone, isOwnerOrManager, isEditor, publishedOrTeam, withStepUp, nobody } from '../lib/access.js'
import { auditHooks } from '../lib/studio/audit.js'
import { DAY, TECHNICAL, hiddenFromOwner } from './avance.js'

// Health Canada / CFIA priority allergens + gluten sources (07 A-3).
export const PRIORITY_ALLERGENS = [
  ['oeufs', 'Œufs', 'Eggs', 'Huevo'],
  ['lait', 'Lait', 'Milk', 'Leche'],
  ['moutarde', 'Moutarde', 'Mustard', 'Mostaza'],
  ['arachides', 'Arachides', 'Peanuts', 'Cacahuetes'],
  ['crustaces-mollusques', 'Crustacés et mollusques', 'Crustaceans and molluscs', 'Crustáceos y moluscos'],
  ['poisson', 'Poisson', 'Fish', 'Pescado'],
  ['sesame', 'Sésame', 'Sesame', 'Sésamo'],
  ['soya', 'Soya', 'Soy', 'Soya'],
  ['sulfites', 'Sulfites', 'Sulphites', 'Sulfitos'],
  ['noix', 'Noix', 'Tree nuts', 'Frutos de cáscara'],
  ['ble-triticale', 'Blé et triticale', 'Wheat and triticale', 'Trigo y triticale'],
  ['gluten', 'Sources de gluten (orge, avoine, seigle)', 'Gluten sources (barley, oats, rye)', 'Fuentes de gluten (cebada, avena, centeno)'],
]

export const PRODUCTION_CATEGORIES = [
  { value: 'gateaux', label: 'Gâteaux' },
  { value: 'viennoiseries', label: 'Viennoiseries' },
  { value: 'pains', label: 'Pains et baguettes' },
  { value: 'patisseries', label: 'Pâtisseries' },
  { value: 'traiteur', label: 'Traiteur' },
]

export const Allergens = {
  slug: 'allergens',
  labels: { singular: 'Allergène', plural: 'Allergènes' },
  admin: { useAsTitle: 'label', group: 'Boutique', hidden: hiddenFromOwner },
  access: { read: anyone, create: isOwnerOrManager, update: isOwnerOrManager, delete: () => false },
  fields: [
    { name: 'code', type: 'text', label: 'Code interne', required: true, unique: true, admin: { className: TECHNICAL } },
    { name: 'label', type: 'text', label: 'Nom', required: true, localized: true },
  ],
}

export const Categories = {
  slug: 'categories',
  labels: { singular: 'Catégorie', plural: 'Catégories' },
  admin: { useAsTitle: 'title', group: 'Boutique', hidden: hiddenFromOwner },
  access: { read: anyone, create: isOwnerOrManager, update: isEditor, delete: isOwnerOrManager },
  fields: [
    { name: 'title', type: 'text', label: 'Titre', required: true, localized: true },
    { name: 'slug', type: 'text', label: 'Adresse de la page', required: true, localized: true, index: true, admin: { className: TECHNICAL } },
    { name: 'intro', type: 'textarea', label: 'Introduction', localized: true },
    { name: 'productionCategory', type: 'select', label: 'Catégorie de production', options: PRODUCTION_CATEGORIES },
    { name: 'order', type: 'number', label: 'Ordre d’affichage', defaultValue: 0 },
  ],
}

// REST and « Avancé » writes on what a customer relies on (16 §2.2, 16b §4 #4). Studio's own actions check the
// role matrix and the step-up, then write with overrideAccess, so Comptoir's « Épuisé » still works there.
const stepUpPG = withStepUp('proprietaire', 'gerant')
const moneyPG = { create: stepUpPG, update: stepUpPG }
const taxOwner = { create: withStepUp('proprietaire'), update: withStepUp('proprietaire') }
const opsPG = { update: isOwnerOrManager }

const ids = (list) => (Array.isArray(list) ? list : []).map((a) => String(a && typeof a === 'object' ? a.id ?? a.value : a)).sort()
const sameIds = (a, b) => JSON.stringify(ids(a)) === JSON.stringify(ids(b))

// « Vérifié par » is never typed: whoever changes the allergen lists is recorded, from the session (G3).
// Studio's « J’ai vérifié la recette » writes its own stamp (studioAudited).
export const stampAllergens = ({ data, originalDoc, req, operation }) => {
  if (!data || !req?.user || req.context?.studioAudited) return data
  const touched = ['allergens', 'mayContain'].some((k) => k in data && (operation === 'create' ? ids(data[k]).length > 0 : !sameIds(data[k], originalDoc?.[k])))
  if (touched) data.allergensVerified = { by: req.user.id, at: new Date().toISOString() }
  return data
}

const productAudit = auditHooks('products')

// One indexable page per product (08 move 3). Facts are data fields so FR/EN/ES never drift.
export const Products = {
  slug: 'products',
  labels: { singular: 'Produit', plural: 'Produits' },
  admin: { useAsTitle: 'title', group: 'Boutique', defaultColumns: ['title', 'category', 'availability', '_status'], hidden: hiddenFromOwner },
  versions: { drafts: true, maxPerDoc: 25 },
  access: { read: publishedOrTeam, create: isOwnerOrManager, update: isEditor, delete: isOwnerOrManager },
  hooks: { beforeChange: [stampAllergens], ...productAudit },
  fields: [
    { name: 'title', type: 'text', label: 'Nom du produit', required: true, localized: true },
    { name: 'slug', type: 'text', label: 'Adresse de la page', required: true, localized: true, index: true, admin: { className: TECHNICAL } },
    { name: 'category', type: 'relationship', relationTo: 'categories', label: 'Catégorie', required: true },
    { name: 'productionCategory', type: 'select', label: 'Catégorie de production', options: PRODUCTION_CATEGORIES, required: true, admin: { className: TECHNICAL } },
    { name: 'summary', type: 'textarea', label: 'Description', localized: true, admin: { description: 'La première phrase répond directement : 40 à 60 mots, avec le nom de la boutique et un fait.' } },
    { name: 'photos', type: 'upload', relationTo: 'media', label: 'Photos', hasMany: true },
    {
      name: 'variants',
      type: 'array',
      label: 'Formats',
      labels: { singular: 'Format', plural: 'Formats' },
      minRows: 1,
      fields: [
        { name: 'label', type: 'text', label: 'Nom du format', required: true, localized: true },
        { name: 'sizeInches', type: 'number', label: 'Taille (pouces)' },
        { name: 'portionsMin', type: 'number', label: 'Portions (minimum)' },
        { name: 'portionsMax', type: 'number', label: 'Portions (maximum)' },
        { name: 'unitWeightGrams', type: 'number', label: 'Poids à l’unité (grammes)', admin: { description: 'Requis pour la règle de taxe des produits de boulangerie.' } },
        {
          name: 'priceCents',
          type: 'number',
          label: 'Prix avant taxes (en cents)',
          admin: { description: 'Exemple : 725 pour 7,25 $. Vide : le prix reste à donner.' },
          access: moneyPG,
        },
        { name: 'sku', type: 'text', label: 'Code d’inventaire', admin: { className: TECHNICAL } },
        // Tax rule rows 4–5 (07 §6): single servings in a prepackaged pack. Empty = sold one by one.
        { name: 'packCount', type: 'number', label: 'Portions par boîte', min: 1, admin: { className: TECHNICAL, description: 'Portions individuelles par boîte (vide = à l’unité).' } },
      ],
    },
    // An approximate price the owner has not checked yet (lib/seed): the site says « prix indicatif » and keeps it out of
    // the structured data; « Ces prix sont les bons » in Studio takes the mention off.
    { name: 'priceEstimated', type: 'checkbox', defaultValue: false, label: 'Prix à vérifier', access: moneyPG, admin: { description: 'Le site affiche « prix indicatif » tant que la case est cochée.' } },
    // Sur mesure: the shop quotes each cake. A size with a price always wins over this.
    { name: 'priceOnRequest', type: 'checkbox', defaultValue: false, label: 'Prix sur demande', access: moneyPG, admin: { description: 'La fiche dit « Prix sur demande » tant qu’aucun format n’a de prix.' } },
    { name: 'allergens', type: 'relationship', relationTo: 'allergens', label: 'Allergènes', hasMany: true, access: moneyPG },
    { name: 'mayContain', type: 'relationship', relationTo: 'allergens', hasMany: true, label: 'Peut contenir', access: moneyPG },
    {
      name: 'allergensVerified',
      type: 'group',
      label: 'Allergènes vérifiés',
      admin: { description: 'Vérifié par une personne, jamais par l’IA. Rempli automatiquement.', readOnly: true },
      access: { create: nobody, update: nobody },
      fields: [
        { name: 'by', type: 'relationship', relationTo: 'users', label: 'Par' },
        { name: 'at', type: 'date', label: 'Le', admin: { date: DAY } },
      ],
    },
    {
      name: 'taxClass',
      type: 'select',
      label: 'Taxe',
      required: true,
      defaultValue: 'pending',
      options: [
        { value: 'pending', label: 'À choisir (vente en ligne bloquée)' },
        { value: 'zero', label: 'Détaxé (produit alimentaire de base)' },
        { value: 'taxable', label: 'Taxable (TPS + TVQ)' },
        { value: 'rule', label: 'Selon la règle des produits de boulangerie (quantité/poids)' },
      ],
      access: taxOwner,
    },
    { name: 'leadTimeHours', type: 'number', label: 'Délai de préparation (heures)', defaultValue: 0, admin: { description: 'Délai minimum de préparation.' } },
    {
      name: 'availability',
      type: 'select',
      label: 'Disponibilité',
      required: true,
      defaultValue: 'instock',
      access: opsPG,
      options: [
        { value: 'instock', label: 'En vente' },
        { value: 'soldout', label: 'Épuisé' },
        { value: 'backorder', label: 'De retour en saison (avec une date)' },
        { value: 'preorder', label: 'Nouveau, jamais vendu (avec une date)' },
        { value: 'discontinued', label: 'Retiré' },
      ],
    },
    { name: 'soldOutUntil', type: 'date', label: 'Épuisé jusqu’au', access: opsPG, admin: { date: DAY, description: 'Par défaut : la prochaine ouverture.' } },
    { name: 'availabilityDate', type: 'date', label: 'Date de disponibilité', access: opsPG, admin: { date: DAY } },
    { name: 'onlineOrderable', type: 'checkbox', label: 'Commande en ligne permise', defaultValue: false, access: opsPG },
    // Ordering engine (10 §3): what one item takes from its production pool, and when it is made.
    { name: 'capacityUnits', type: 'number', label: 'Unités de capacité', min: 1, admin: { className: TECHNICAL, description: 'Unités de capacité par article (vide = 1).' } },
    { name: 'productionOffsetDays', type: 'number', label: 'Jours d’avance de production', min: 0, admin: { className: TECHNICAL, description: 'Fait la veille = 1 (vide = le jour même).' } },
    { name: 'cakeMessageMax', type: 'number', label: 'Message sur le gâteau : nombre de caractères', min: 1, admin: { className: TECHNICAL, description: 'Caractères permis pour le message sur le gâteau (vide = pas de message).' } },
    // Vendu auparavant → BackOrder (et non PreOrder) quand il revient (06 k).
    { name: 'everSold', type: 'checkbox', defaultValue: false, label: 'Déjà vendu (produit qui revient)', admin: { className: TECHNICAL } },
    { name: 'vitrine', type: 'checkbox', defaultValue: false, label: 'Dans la vitrine du jour', access: opsPG, admin: { className: TECHNICAL } },
    { name: 'vitrinePlanned', type: 'number', label: 'Quantité prévue aujourd’hui', access: opsPG, admin: { className: TECHNICAL } },
    { name: 'season', type: 'relationship', relationTo: 'seasons', label: 'Saison' },
  ],
}

export const Seasons = {
  slug: 'seasons',
  labels: { singular: 'Saison', plural: 'Saisons' },
  admin: { useAsTitle: 'name', group: 'Boutique', hidden: hiddenFromOwner },
  access: { read: anyone, create: isOwnerOrManager, update: isOwnerOrManager, delete: isOwnerOrManager },
  fields: [
    { name: 'name', type: 'text', label: 'Nom', required: true, localized: true },
    { name: 'key', type: 'text', label: 'Code interne', required: true, unique: true },
    {
      name: 'mode',
      type: 'select',
      label: 'Le client choisit d’abord',
      defaultValue: 'date-first',
      options: [
        { value: 'date-first', label: 'La date' },
        { value: 'product-first', label: 'Le produit' },
      ],
    },
    { name: 'preorderOpensAt', type: 'date', label: 'Précommandes : ouverture', admin: { date: DAY } },
    { name: 'preorderClosesAt', type: 'date', label: 'Précommandes : fermeture', admin: { date: DAY } },
    { name: 'pickupDates', type: 'array', label: 'Dates de cueillette', labels: { singular: 'Date', plural: 'Dates' }, fields: [{ name: 'date', type: 'date', label: 'Date', required: true, admin: { date: DAY } }] },
    { name: 'active', type: 'checkbox', label: 'En cours', defaultValue: false },
  ],
}
