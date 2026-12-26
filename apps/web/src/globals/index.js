import { anyone, isOwner, isOwnerOrManager, isOwnerOrAgency, hasRole, withStepUp } from '../lib/access.js'
import { withRevalidation } from '../lib/revalidate.js'
import { auditHooks } from '../lib/studio/audit.js'
import { DAY, LANGUAGES, TECHNICAL } from '../collections/avance.js'
import { SITE_CODES } from '../lib/site-codes.js'

const weekdays = [
  { value: 'Monday', label: 'lundi' },
  { value: 'Tuesday', label: 'mardi' },
  { value: 'Wednesday', label: 'mercredi' },
  { value: 'Thursday', label: 'jeudi' },
  { value: 'Friday', label: 'vendredi' },
  { value: 'Saturday', label: 'samedi' },
  { value: 'Sunday', label: 'dimanche' },
]

// The entity: one source of truth for NAP, schema, footer, GBP sync (v1 L8).
// The name is locked: only the owner can change it (G-GBP name lock).
export const Business = {
  slug: 'business',
  label: 'Nom et adresse de la boutique',
  admin: { group: 'Boutique' },
  access: { read: anyone, update: isOwnerOrManager },
  hooks: auditHooks('business', { global: true }),
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'Nom de la boutique',
      required: true,
      defaultValue: 'Pâtisserie Coco Vanille',
      access: { update: ({ req: { user } }) => hasRole(user, 'proprietaire') },
    },
    { name: 'alternateName', type: 'text', label: 'Autres noms', hasMany: true },
    { name: 'legalName', type: 'text', label: 'Nom légal' },
    { name: 'neq', type: 'text', label: 'NEQ' },
    { name: 'categorySentence', type: 'textarea', label: 'Ce que fait la boutique, en une phrase', localized: true },
    { name: 'phone', type: 'text', label: 'Téléphone', admin: { description: 'Avec le code du pays, sans espace. Exemple : +14503727177' } },
    { name: 'phoneDisplay', type: 'text', label: 'Téléphone tel qu’affiché', admin: { description: 'Exemple : 450-372-7177' } },
    {
      name: 'mobile',
      type: 'text',
      label: 'Cellulaire',
      admin: {
        description: 'Avec le code du pays, sans espace. Exemple : +14385287818. Affiché comme « Cellulaire », sans promettre de réponse par texto.',
      },
    },
    { name: 'mobileDisplay', type: 'text', label: 'Cellulaire tel qu’affiché', admin: { description: 'Exemple : 438-528-7818' } },
    { name: 'email', type: 'email', label: 'Courriel' },
    {
      name: 'address',
      type: 'group',
      label: 'Adresse',
      fields: [
        { name: 'street', type: 'text', label: 'Rue' },
        { name: 'city', type: 'text', label: 'Ville', defaultValue: 'Granby' },
        { name: 'region', type: 'text', label: 'Province', defaultValue: 'QC' },
        { name: 'postalCode', type: 'text', label: 'Code postal' },
        { name: 'country', type: 'text', label: 'Pays', defaultValue: 'CA' },
      ],
    },
    { name: 'geo', type: 'group', label: 'Position sur la carte', admin: { className: TECHNICAL }, fields: [{ name: 'lat', type: 'number', label: 'Latitude' }, { name: 'lng', type: 'number', label: 'Longitude' }] },
    {
      name: 'google',
      type: 'group',
      label: 'Fiche Google',
      fields: [
        { name: 'cid', type: 'text', label: 'Identifiant CID', admin: { className: TECHNICAL } },
        { name: 'kgmid', type: 'text', label: 'Identifiant KGMID', admin: { className: TECHNICAL } },
        { name: 'placeId', type: 'text', label: 'Identifiant Place ID', admin: { className: TECHNICAL } },
        { name: 'reviewLink', type: 'text', label: 'Lien pour laisser un avis', admin: { description: 'Là où mène le code QR des avis.' } },
        { name: 'rating', type: 'number', label: 'Note' },
        { name: 'reviewCount', type: 'number', label: 'Nombre d’avis' },
        { name: 'ratingAsOf', type: 'date', label: 'Note relevée le', admin: { date: DAY } },
      ],
    },
    { name: 'sameAs', type: 'array', label: 'Autres profils sur le Web', labels: { singular: 'Profil', plural: 'Profils' }, admin: { className: TECHNICAL }, fields: [{ name: 'url', type: 'text', label: 'Adresse', required: true }, { name: 'verified', type: 'checkbox', label: 'Vérifié' }] },
    { name: 'priceRange', type: 'text', label: 'Gamme de prix', admin: { className: TECHNICAL } },
    { name: 'languagesServed', type: 'select', label: 'Langues parlées à la boutique', hasMany: true, options: LANGUAGES, defaultValue: ['fr'] },
    {
      name: 'privacyOfficer',
      type: 'group',
      label: 'Responsable de la vie privée',
      admin: { description: 'Personne responsable de la protection des renseignements personnels (Loi 25).' },
      fields: [
        { name: 'name', type: 'text', label: 'Nom' },
        { name: 'title', type: 'text', label: 'Titre' },
        { name: 'email', type: 'email', label: 'Courriel' },
      ],
    },
    { name: 'mapaqPermit', type: 'text', label: 'Permis du MAPAQ', admin: { className: TECHNICAL } },
    { name: 'parking', type: 'textarea', label: 'Stationnement', localized: true },
    { name: 'seats', type: 'number', label: 'Places assises' },
  ],
}

// « Boutique & heures »: regular hours, special days, closure, busy mode, pause, ordering rules.
// REST and « Avancé »: owner and manager. Comptoir's « Délai allongé » (and « Fermeture » when the owner allows it)
// are Studio actions, checked against the role matrix and written server-side.
export const Shop = {
  slug: 'shop',
  label: 'Boutique et heures',
  admin: { group: 'Boutique' },
  access: { read: anyone, update: isOwnerOrManager },
  hooks: auditHooks('shop', { global: true }),
  fields: [
    {
      name: 'hours',
      type: 'array',
      label: 'Heures habituelles',
      labels: { singular: 'Jour', plural: 'Jours' },
      admin: { description: 'Vide : les heures restent à donner.' },
      fields: [
        { name: 'day', type: 'select', label: 'Jour', required: true, options: weekdays },
        { name: 'opens', type: 'text', label: 'Ouverture', required: true, admin: { description: 'Heure sur 24 h. Exemple : 09:00' } },
        { name: 'closes', type: 'text', label: 'Fermeture', required: true },
      ],
    },
    {
      name: 'specialDays',
      type: 'array',
      label: 'Jours spéciaux',
      labels: { singular: 'Jour spécial', plural: 'Jours spéciaux' },
      fields: [
        { name: 'date', type: 'date', label: 'Date', required: true, admin: { date: DAY } },
        { name: 'label', type: 'text', label: 'Nom du jour', localized: true },
        {
          name: 'state',
          type: 'select',
          label: 'État',
          defaultValue: 'to_confirm',
          options: [
            { value: 'to_confirm', label: 'À confirmer' },
            { value: 'closed', label: 'Fermé' },
            { value: 'open', label: 'Ouvert' },
            { value: 'special', label: 'Heures spéciales' },
          ],
        },
        { name: 'opens', type: 'text', label: 'Ouverture' },
        { name: 'closes', type: 'text', label: 'Fermeture' },
      ],
    },
    {
      name: 'closure',
      type: 'group',
      label: 'Fermeture exceptionnelle',
      fields: [
        { name: 'active', type: 'checkbox', label: 'Boutique fermée', defaultValue: false },
        {
          name: 'reason',
          type: 'select',
          label: 'Raison',
          options: [
            { value: 'tempete', label: 'Tempête' },
            { value: 'maladie', label: 'Maladie' },
            { value: 'bris', label: 'Bris' },
            { value: 'autre', label: 'Autre' },
          ],
        },
        { name: 'until', type: 'date', label: 'Jusqu’au', admin: { date: DAY } },
        { name: 'message', type: 'text', label: 'Message aux clients', localized: true },
      ],
    },
    { name: 'busy', type: 'group', label: 'Délai allongé', fields: [{ name: 'extraMinutes', type: 'number', label: 'Minutes de plus', defaultValue: 0 }, { name: 'until', type: 'date', label: 'Jusqu’à', admin: { date: DAY } }] },
    { name: 'onlinePause', type: 'group', label: 'Pause en ligne', fields: [{ name: 'active', type: 'checkbox', label: 'En pause', defaultValue: false }, { name: 'until', type: 'date', label: 'Jusqu’à', admin: { date: DAY } }] },
    {
      name: 'ordering',
      type: 'group',
      label: 'Commande en ligne',
      fields: [
        { name: 'enabled', type: 'checkbox', label: 'Commande en ligne ouverte', defaultValue: false, admin: { description: 'Décoché : le site montre le formulaire de demande.' } },
        { name: 'nextDayCutoff', type: 'text', label: 'Heure limite pour le lendemain', admin: { description: 'Pour « commandez avant … pour demain ». Heure sur 24 h, exemple : 14:00. Vide : l’heure reste à donner.' } },
        { name: 'windowMinutes', type: 'number', label: 'Durée d’une plage (minutes)', defaultValue: 15 },
        { name: 'maxPerWindow', type: 'number', label: 'Commandes par plage', defaultValue: 4 },
        { name: 'maxDaysAhead', type: 'number', label: 'Jours d’avance', defaultValue: 30 },
        // Money: the owner, after a fresh identity check (16b §4 #4), like Studio's « Acompte ».
        { name: 'depositPercent', type: 'number', label: 'Acompte (%)', access: { update: withStepUp('proprietaire') } },
        { name: 'quoteValidHours', type: 'number', label: 'Soumission valide (heures)', defaultValue: 72 },
        { name: 'termsVersion', type: 'text', label: 'Version des conditions', admin: { className: TECHNICAL } },
      ],
    },
    // « Écrivez-nous », the site's own chat (Studio › Messages). Off: no new conversation, the button leaves the site.
    {
      name: 'chat',
      type: 'group',
      label: 'Écrivez-nous',
      fields: [{ name: 'enabled', type: 'checkbox', label: 'Afficher « Écrivez-nous » sur le site', defaultValue: true, admin: { description: 'Décoché : plus de nouvelle conversation; celles en cours restent dans Studio › Messages.' } }],
    },
  ],
}

// Both show on every public page (footer NAP and hours, closure banner, JSON-LD): a change refreshes the site.
// How customers pay and the shop's Stripe account (Studio › Plus › Paiement, lib/studio/actions/payment.js). Studio writes it;
// nothing reads it over the API but the owner, and the secret key and the webhook secret are stored encrypted
// (lib/payments/secrets.js), so a database dump alone gives nothing.
const sealed = { read: () => false, update: () => false, create: () => false }
export const PaymentSettings = {
  slug: 'payment-settings',
  label: 'Paiement',
  admin: { group: 'Boutique', hidden: true },
  access: { read: isOwner, update: () => false },
  hooks: auditHooks('payment-settings', { global: true }),
  fields: [
    { name: 'counterEnabled', type: 'checkbox', label: 'Paiement à la cueillette' },
    { name: 'onlineEnabled', type: 'checkbox', label: 'Paiement en ligne' },
    { name: 'stripePublishableKey', type: 'text', label: 'Clé publiable Stripe' },
    { name: 'stripeSecretKey', type: 'textarea', label: 'Clé secrète Stripe', access: sealed },
    { name: 'stripeWebhookSecret', type: 'textarea', label: 'Secret du webhook Stripe', access: sealed },
    { name: 'stripeWebhookId', type: 'text', label: 'Numéro du webhook Stripe' },
    { name: 'stripeWebhookUrl', type: 'text', label: 'Adresse du webhook Stripe' },
    { name: 'stripeAccountId', type: 'text', label: 'Numéro du compte Stripe' },
    { name: 'stripeAccountName', type: 'text', label: 'Nom du compte Stripe' },
    { name: 'stripeLive', type: 'checkbox', label: 'Mode réel' },
    { name: 'stripeChargesEnabled', type: 'checkbox', label: 'Paiements activés par Stripe' },
    { name: 'stripeConnectedAt', type: 'date', label: 'Connecté le', admin: { date: DAY } },
  ],
}

// The codes that prove to Google, Pinterest, Meta and Bing that the site is the shop's: on every public page, written by
// Studio › Plus › Google, Pinterest et Meta (lib/studio/actions/site-codes.js), which checks what was pasted.
export const SiteCodes = {
  slug: 'site-codes',
  label: 'Google, Pinterest et Meta',
  admin: { group: 'Boutique', hidden: true },
  access: { read: isOwnerOrAgency, update: () => false },
  hooks: auditHooks('site-codes', { global: true }),
  fields: SITE_CODES.map(({ key, label }) => ({ name: key, type: 'text', label })),
}

export const globals = [Business, Shop, PaymentSettings, SiteCodes].map((g) => withRevalidation(g, { global: true }))
export { isOwner }
