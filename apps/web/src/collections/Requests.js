import { customerFields } from './Orders.js'
import { PRODUCTION_CATEGORIES } from './Catalog.js'
import { isOwnerOrManager, hasRole, nobody } from '../lib/access.js'
import { auditHooks } from '../lib/studio/audit.js'
import { DAY, LANGUAGES, PAYMENT_STATUSES, TECHNICAL, hiddenFromOwner } from './avance.js'

// Custom-cake requests: request → price → deposit link (16 §3.4, 10 §5.2). Read-only over REST and « Avancé »:
// the public form, the quote, the deposit and the worker write server-side (like orders).
export const Requests = {
  slug: 'requests',
  labels: { singular: 'Demande de gâteau', plural: 'Demandes de gâteaux' },
  admin: { useAsTitle: 'occasion', group: 'Commandes', defaultColumns: ['occasion', 'eventDate', 'status', 'answerBy'], hidden: hiddenFromOwner },
  access: { read: isOwnerOrManager, create: nobody, update: nobody, delete: nobody },
  hooks: auditHooks('requests'),
  fields: [
    {
      name: 'status',
      type: 'select',
      label: 'État',
      defaultValue: 'new',
      options: [
        { value: 'new', label: 'Nouvelle' },
        { value: 'quoted', label: 'Soumission envoyée' },
        { value: 'deposit_paid', label: 'Acompte payé' },
        { value: 'confirmed', label: 'Confirmée' },
        { value: 'declined', label: 'Refusée' },
        { value: 'expired', label: 'Expirée' },
      ],
      index: true,
    },
    {
      name: 'source',
      type: 'select',
      label: 'Provenance',
      defaultValue: 'web',
      options: [
        { value: 'web', label: 'Site' },
        { value: 'phone', label: 'Téléphone' },
      ],
    },
    { name: 'occasion', type: 'text', label: 'Occasion', required: true },
    { name: 'guests', type: 'number', label: 'Nombre de personnes' },
    { name: 'eventDate', type: 'date', label: 'Date de cueillette souhaitée', required: true, index: true, admin: { date: DAY } },
    { name: 'flavour', type: 'text', label: 'Saveur' },
    { name: 'cakeMessage', type: 'text', label: 'Message sur le gâteau' },
    { name: 'details', type: 'textarea', label: 'Détails' },
    // Inspiration photos stay private (staff only), unlike the public media library.
    { name: 'photos', type: 'upload', relationTo: 'request-photos', label: 'Photos d’inspiration', hasMany: true, maxRows: 3 },
    { name: 'hasAllergy', type: 'checkbox', label: 'Allergie signalée', defaultValue: false, admin: { description: 'Toujours traitée par téléphone.' } },
    { name: 'customer', type: 'group', label: 'Client', fields: customerFields },
    { name: 'answerBy', type: 'date', label: 'Répondre avant le', admin: { date: DAY, description: 'Réponse promise dans les 24 h.' } },
    // An open quote holds this much of its day's pool until it expires (10 §5.2).
    { name: 'productionCategory', type: 'select', label: 'Catégorie de production', defaultValue: 'gateaux', options: PRODUCTION_CATEGORIES },
    { name: 'capacityUnits', type: 'number', label: 'Unités de capacité', defaultValue: 1, min: 1 },
    {
      name: 'quote',
      type: 'group',
      label: 'Soumission (montants en cents)',
      fields: [
        { name: 'subtotalCents', type: 'number', label: 'Sous-total', admin: { description: 'Prix avant taxes.' } },
        {
          name: 'taxClass',
          type: 'select',
          label: 'Taxe',
          options: [
            { value: 'zero', label: 'Détaxé' },
            { value: 'taxable', label: 'Taxable (TPS + TVQ)' },
            { value: 'rule', label: 'Selon la règle des produits de boulangerie' },
          ],
        },
        { name: 'gstCents', type: 'number', label: 'TPS' },
        { name: 'qstCents', type: 'number', label: 'TVQ' },
        { name: 'totalCents', type: 'number', label: 'Total', admin: { description: 'Total avec taxes.' } },
        { name: 'depositPercent', type: 'number', label: 'Acompte (%)' },
        { name: 'depositCents', type: 'number', label: 'Acompte' },
        { name: 'balanceCents', type: 'number', label: 'Solde' },
        { name: 'validUntil', type: 'date', label: 'Valide jusqu’au', admin: { date: DAY } },
        { name: 'paymentLink', type: 'text', label: 'Lien de paiement', admin: { className: TECHNICAL } },
        { name: 'sentAt', type: 'date', label: 'Envoyée le', admin: { date: DAY } },
      ],
    },
    {
      name: 'payment',
      type: 'group',
      label: 'Paiement',
      fields: [
        {
          name: 'provider',
          type: 'select',
          label: 'Façon de payer',
          options: [
            { value: 'stripe', label: 'Stripe' },
            { value: 'square', label: 'Square' },
            { value: 'mock', label: 'Essai (développement)' },
            { value: 'none', label: 'Aucune' },
          ],
          defaultValue: 'none',
        },
        { name: 'reference', type: 'text', label: 'Référence', index: true },
        { name: 'status', type: 'select', label: 'État', options: PAYMENT_STATUSES, defaultValue: 'none' },
        { name: 'paidAt', type: 'date', label: 'Payé le', admin: { date: DAY } },
      ],
    },
    // Express acceptance of the conditions on the deposit page (07 O2, O3).
    {
      name: 'consent',
      type: 'group',
      label: 'Consentements',
      fields: [
        { name: 'termsAcceptedAt', type: 'date', label: 'Conditions acceptées le', admin: { date: DAY } },
        { name: 'termsVersion', type: 'text', label: 'Version des conditions' },
        { name: 'bindingLanguage', type: 'select', label: 'Langue des conditions', options: LANGUAGES },
      ],
    },
    // Opaque token for the customer's links (thanks page, deposit payment).
    { name: 'accessToken', type: 'text', label: 'Jeton des liens du client', index: true, admin: { className: TECHNICAL, readOnly: true } },
    { name: 'order', type: 'relationship', relationTo: 'orders', label: 'Commande' },
    { name: 'attribution', type: 'json', label: 'Provenance du client', admin: { className: TECHNICAL } },
    { name: 'timeline', type: 'json', label: 'Historique', admin: { className: TECHNICAL, description: 'Historique des changements d’état.' } },
  ],
}

// Photos sent with a request: readable by the owner and the manager only, never public (Loi 25 minimisation).
// Off the owner's menu like the requests themselves: Studio › Demandes shows them. The manager keeps the list.
export const RequestPhotos = {
  slug: 'request-photos',
  labels: { singular: 'Photo d’une demande', plural: 'Photos des demandes' },
  admin: { group: 'Commandes', hidden: ({ user }) => !hasRole(user, 'gerant') },
  access: { read: isOwnerOrManager, create: nobody, update: isOwnerOrManager, delete: isOwnerOrManager },
  upload: {
    staticDir: 'media/demandes',
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    imageSizes: [{ name: 'thumb', width: 480, height: 480, fit: 'inside', formatOptions: { format: 'webp', options: { quality: 70 } } }],
  },
  fields: [{ name: 'alt', type: 'text', label: 'Ce qu’on voit sur la photo' }],
}
