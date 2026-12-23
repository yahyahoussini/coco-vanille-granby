import { anyone, isOwnerOrAgency, isEditor, publishedOrTeam } from '../lib/access.js'
import { DAY, TECHNICAL, hiddenFromOwner } from './avance.js'

// Page copy following the page contract (v1 §7, rank-first 02-page-contract):
// h1 with the searcher's words → 40–60-word answer block (brand + place + dated number)
// → question-phrased sections → key facts → FAQ in <details> → one primary action.
export const Pages = {
  slug: 'pages',
  labels: { singular: 'Page', plural: 'Pages' },
  // By its title, not its internal key: that is how the shop knows a page. The key and the tier stay one tap away in « Colonnes ».
  admin: { useAsTitle: 'title', group: 'Contenu', defaultColumns: ['title', '_status', 'updatedAt'] },
  versions: { drafts: true, maxPerDoc: 50 },
  access: { read: publishedOrTeam, create: isOwnerOrAgency, update: isEditor, delete: isOwnerOrAgency },
  fields: [
    // The key in the page registry (src/lib/routes.js).
    { name: 'key', type: 'text', label: 'Code interne de la page', required: true, unique: true, admin: { className: TECHNICAL, description: 'Relie la page à son adresse sur le site.' } },
    {
      // "status" would collide with Payload's draft enum (_status) in Postgres.
      name: 'tier',
      type: 'select',
      label: 'Importance',
      defaultValue: 'core',
      admin: { className: TECHNICAL },
      options: [
        { value: 'core', label: 'Essentielle' },
        { value: 'conditional', label: 'Conditionnelle (faits du propriétaire requis)' },
        { value: 'frozen', label: 'Gelée' },
      ],
    },
    { name: 'condition', type: 'text', label: 'Condition de publication', admin: { className: TECHNICAL, description: 'Ce qui doit être vrai pour publier.' } },
    { name: 'title', type: 'text', label: 'Titre (onglet et Google)', required: true, localized: true, admin: { description: 'Moins de 60 caractères.' } },
    { name: 'description', type: 'textarea', label: 'Description pour Google', localized: true, admin: { description: '140 à 160 caractères qui donnent la réponse.' } },
    { name: 'h1', type: 'text', label: 'Grand titre sur la page', localized: true, admin: { className: TECHNICAL } },
    { name: 'answer', type: 'textarea', label: 'Réponse courte', localized: true, admin: { className: TECHNICAL, description: '40 à 60 mots : la marque, le service, le lieu et un fait daté.' } },
    {
      name: 'sections',
      type: 'array',
      label: 'Sections',
      labels: { singular: 'Section', plural: 'Sections' },
      localized: true,
      fields: [
        { name: 'heading', type: 'text', label: 'Titre de la section', required: true, admin: { description: 'Une vraie question de client.' } },
        { name: 'answer', type: 'textarea', label: 'Réponse', required: true, admin: { description: 'La première phrase répond.' } },
        { name: 'body', type: 'textarea', label: 'Suite du texte' },
        { name: 'list', type: 'array', label: 'Liste', labels: { singular: 'Élément', plural: 'Éléments' }, fields: [{ name: 'item', type: 'text', label: 'Élément', required: true }] },
      ],
    },
    {
      name: 'faq',
      type: 'array',
      label: 'Questions fréquentes',
      labels: { singular: 'Question', plural: 'Questions' },
      localized: true,
      fields: [
        { name: 'question', type: 'text', label: 'Question', required: true },
        { name: 'answer', type: 'textarea', label: 'Réponse', required: true },
      ],
    },
    { name: 'hero', type: 'upload', relationTo: 'media', label: 'Photo principale' },
    { name: 'author', type: 'text', label: 'Signature', defaultValue: 'L’équipe Coco Vanille' },
    { name: 'changeNote', type: 'text', label: 'Note de changement', localized: true, admin: { description: 'Une ligne : ce qui a changé.' } },
    { name: 'contentUpdatedAt', type: 'date', label: 'Contenu mis à jour le', admin: { date: DAY } },
  ],
}

export const Redirects = {
  slug: 'redirects',
  labels: { singular: 'Redirection', plural: 'Redirections' },
  admin: { useAsTitle: 'from', group: 'Contenu', hidden: hiddenFromOwner },
  access: { read: anyone, create: isOwnerOrAgency, update: isOwnerOrAgency, delete: isOwnerOrAgency },
  fields: [
    { name: 'from', type: 'text', label: 'Ancienne adresse', required: true, unique: true },
    { name: 'to', type: 'text', label: 'Nouvelle adresse', required: true },
    {
      name: 'code',
      type: 'select',
      label: 'Type',
      defaultValue: '301',
      options: [
        { value: '301', label: '301 : déplacée pour de bon' },
        { value: '302', label: '302 : déplacée pour un temps' },
        { value: '410', label: '410 : retirée pour de bon' },
      ],
    },
  ],
}
