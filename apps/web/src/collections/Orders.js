import { hasRole, nobody } from '../lib/access.js'
import { auditHooks } from '../lib/studio/audit.js'
import { DAY, DAY_TIME, LANGUAGES, PAYMENT_STATUSES, TECHNICAL, hiddenFromOwner } from './avance.js'

// Order state machine (10 §2): pending_payment → paid → ready → picked_up
// (+ not_picked_up, cancelled, refunded). « En préparation » is derived, never tapped.
export const ORDER_STATUSES = ['pending_payment', 'paid', 'ready', 'picked_up', 'not_picked_up', 'cancelled', 'refunded']

const STATUS_LABELS = {
  pending_payment: 'En attente de paiement',
  paid: 'Confirmée',
  ready: 'Prête',
  picked_up: 'Récupérée',
  not_picked_up: 'Pas récupérée',
  cancelled: 'Annulée',
  refunded: 'Remboursée',
}

export const customerFields = [
  { name: 'firstName', type: 'text', label: 'Prénom', required: true },
  { name: 'lastName', type: 'text', label: 'Nom' },
  { name: 'phone', type: 'text', label: 'Téléphone' },
  { name: 'email', type: 'email', label: 'Courriel' },
  { name: 'language', type: 'select', label: 'Langue', defaultValue: 'fr', options: LANGUAGES },
]

// Agence sees counts, not customer names, phones, codes, cake messages or the history (Loi 25 minimisation, 16 §1.1).
export const hideFromAgency = { read: ({ req: { user } }) => hasRole(user, 'proprietaire', 'gerant', 'comptoir') }

// Read-only over REST and « Avancé »: every change goes through the checkout, the payment code, the worker or a
// Studio action (role matrix, state machine, audit log), all server-side with overrideAccess (10 §2, 16 §2.2).
export const Orders = {
  slug: 'orders',
  labels: { singular: 'Commande', plural: 'Commandes' },
  admin: { useAsTitle: 'number', group: 'Commandes', defaultColumns: ['number', 'status', 'pickupDate', 'total'], hidden: hiddenFromOwner },
  access: {
    read: ({ req: { user } }) => hasRole(user, 'proprietaire', 'gerant', 'comptoir', 'agence'),
    create: nobody,
    update: nobody,
    delete: nobody,
  },
  hooks: auditHooks('orders'),
  fields: [
    { name: 'number', type: 'number', label: 'Numéro', unique: true, index: true },
    { name: 'status', type: 'select', label: 'État', required: true, defaultValue: 'pending_payment', options: ORDER_STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] })), index: true },
    {
      name: 'source',
      type: 'select',
      label: 'Provenance',
      defaultValue: 'web',
      options: [
        { value: 'web', label: 'Site' },
        { value: 'phone', label: 'Téléphone' },
        { value: 'request', label: 'Demande de gâteau' },
      ],
    },
    { name: 'locale', type: 'select', label: 'Langue de la commande', defaultValue: 'fr', options: LANGUAGES, admin: { description: 'Copie du contrat : français d’abord.' } },
    { name: 'customer', type: 'group', label: 'Client', fields: customerFields, access: hideFromAgency },
    {
      name: 'items',
      type: 'array',
      label: 'Articles',
      labels: { singular: 'Article', plural: 'Articles' },
      minRows: 1,
      fields: [
        { name: 'product', type: 'relationship', relationTo: 'products', label: 'Produit' },
        { name: 'variantIndex', type: 'number', label: 'Numéro du format' },
        { name: 'title', type: 'text', label: 'Nom', required: true },
        { name: 'variantLabel', type: 'text', label: 'Format' },
        { name: 'qty', type: 'number', label: 'Quantité', required: true, min: 1 },
        { name: 'unitPriceCents', type: 'number', label: 'Prix à l’unité (en cents)', required: true },
        { name: 'taxClass', type: 'text', label: 'Taxe' },
        { name: 'message', type: 'text', label: 'Message sur le gâteau', access: hideFromAgency },
        // Capacity snapshot: what this line takes from which pool, on which production day (10 §3).
        { name: 'productionCategory', type: 'text', label: 'Catégorie de production' },
        { name: 'units', type: 'number', label: 'Unités de capacité' },
        { name: 'productionDate', type: 'text', label: 'Jour de production', admin: { description: 'AAAA-MM-JJ' } },
      ],
    },
    { name: 'pickupDate', type: 'date', label: 'Date de cueillette', index: true, admin: { date: DAY } },
    { name: 'pickupWindowStart', type: 'text', label: 'Cueillette : début', admin: { description: 'HH:MM, heure de Granby' } },
    { name: 'pickupWindowEnd', type: 'text', label: 'Cueillette : fin' },
    { name: 'pickupCode', type: 'text', label: 'Code de cueillette', access: hideFromAgency, admin: { description: 'Code à 4 chiffres montré au client.' } },
    // A web order holds its window and capacity for 10 minutes while the customer pays (10 §3.3).
    { name: 'holdExpiresAt', type: 'date', label: 'Plage gardée jusqu’à', admin: { className: TECHNICAL, date: DAY_TIME } },
    // Opaque token for the customer's payment, thanks and calendar links (never the order number alone).
    { name: 'accessToken', type: 'text', label: 'Jeton des liens du client', index: true, access: hideFromAgency, admin: { className: TECHNICAL, readOnly: true } },
    { name: 'request', type: 'relationship', relationTo: 'requests', label: 'Demande de gâteau' },
    {
      name: 'totals',
      type: 'group',
      label: 'Totaux (en cents)',
      fields: [
        { name: 'subtotalCents', type: 'number', label: 'Sous-total' },
        { name: 'gstCents', type: 'number', label: 'TPS' },
        { name: 'qstCents', type: 'number', label: 'TVQ' },
        { name: 'totalCents', type: 'number', label: 'Total' },
        { name: 'depositCents', type: 'number', label: 'Acompte' },
        { name: 'balanceCents', type: 'number', label: 'Solde' },
      ],
    },
    {
      name: 'payment',
      type: 'group',
      label: 'Paiement',
      fields: [
        // 'mock' = simulated payment (development and tests only, lib/payments).
        {
          name: 'provider',
          type: 'select',
          label: 'Façon de payer',
          options: [
            { value: 'stripe', label: 'Stripe' },
            { value: 'square', label: 'Square' },
            { value: 'counter', label: 'À la cueillette' },
            { value: 'mock', label: 'Essai (développement)' },
            { value: 'none', label: 'Aucune' },
          ],
          defaultValue: 'none',
        },
        {
          name: 'kind',
          type: 'select',
          label: 'Montant',
          options: [
            { value: 'full', label: 'Complet' },
            { value: 'deposit', label: 'Acompte' },
          ],
          defaultValue: 'full',
        },
        { name: 'reference', type: 'text', label: 'Référence', index: true },
        { name: 'status', type: 'select', label: 'État', options: PAYMENT_STATUSES, defaultValue: 'none' },
        { name: 'amountCents', type: 'number', label: 'Montant payé (en cents)' },
        { name: 'paidAt', type: 'date', label: 'Payé le', admin: { date: DAY } },
        { name: 'refundDueBy', type: 'date', label: 'À rembourser avant le', admin: { date: DAY } },
      ],
    },
    // Retained 30 days after pickup, then deleted (16 §6.2 nightly retention).
    { name: 'allergyNote', type: 'textarea', label: 'Note sur les allergies', access: hideFromAgency },
    {
      name: 'consent',
      type: 'group',
      label: 'Consentements',
      access: hideFromAgency,
      fields: [
        { name: 'termsAcceptedAt', type: 'date', label: 'Conditions acceptées le', admin: { date: DAY } },
        { name: 'termsVersion', type: 'text', label: 'Version des conditions' },
        // Language of the conditions the customer expressly chose to be bound by (07 O3; French first).
        { name: 'bindingLanguage', type: 'select', label: 'Langue des conditions', options: LANGUAGES },
        // Separate unticked boxes (07 O10), stored with the wording version.
        { name: 'reviewRequest', type: 'checkbox', label: 'Demande d’avis', defaultValue: false },
        { name: 'marketing', type: 'checkbox', label: 'Précommandes saisonnières', defaultValue: false },
        { name: 'birthdayReminder', type: 'checkbox', label: 'Rappel d’anniversaire', defaultValue: false },
        { name: 'analytics', type: 'checkbox', label: 'Mesure d’audience', defaultValue: false },
        { name: 'textVersion', type: 'text', label: 'Version du texte' },
      ],
    },
    { name: 'attribution', type: 'json', label: 'Provenance du client', admin: { className: TECHNICAL, description: 'Campagne publicitaire, langue, « comment nous avez-vous connus? »' } },
    { name: 'boxToken', type: 'text', label: 'Jeton de la boîte', index: true, access: hideFromAgency, admin: { className: TECHNICAL } },
    { name: 'contractSentAt', type: 'date', label: 'Copie du contrat envoyée le', admin: { date: DAY, className: TECHNICAL } },
    { name: 'timeline', type: 'json', label: 'Historique', access: hideFromAgency, admin: { className: TECHNICAL, description: 'Historique des changements d’état.' } },
  ],
}
