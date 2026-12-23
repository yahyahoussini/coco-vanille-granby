import { isOwnerOrManager, hasRole, nobody } from '../lib/access.js'
import { auditHooks } from '../lib/studio/audit.js'
import { DAY_TIME, LANGUAGES, hiddenFromOwner } from './avance.js'

// Reviews from Google (API later, typed in until it is approved), replied within 24 h in the reviewer's
// language (M1). No per-staff fields of any kind (G20).
export const Reviews = {
  slug: 'reviews',
  labels: { singular: 'Avis', plural: 'Avis' },
  admin: { useAsTitle: 'author', group: 'Avis', defaultColumns: ['author', 'rating', 'status', 'receivedAt'], hidden: hiddenFromOwner },
  access: {
    read: ({ req: { user } }) => hasRole(user, 'proprietaire', 'gerant', 'agence'),
    create: isOwnerOrManager,
    update: isOwnerOrManager,
    delete: nobody,
  },
  hooks: auditHooks('reviews'),
  fields: [
    {
      name: 'platform',
      type: 'select',
      label: 'Site',
      defaultValue: 'google',
      options: [
        { value: 'google', label: 'Google' },
        { value: 'facebook', label: 'Facebook' },
        { value: 'tripadvisor', label: 'Tripadvisor' },
        { value: 'yelp', label: 'Yelp' },
      ],
    },
    { name: 'externalId', type: 'text', label: 'Numéro sur ce site', index: true },
    { name: 'author', type: 'text', label: 'Nom de la personne', required: true, admin: { description: 'Nom affiché sur la plateforme.' } },
    { name: 'rating', type: 'number', label: 'Note (1 à 5)', min: 1, max: 5, required: true },
    { name: 'text', type: 'textarea', label: 'Texte de l’avis' },
    { name: 'language', type: 'select', label: 'Langue', defaultValue: 'fr', options: LANGUAGES },
    { name: 'receivedAt', type: 'date', label: 'Reçu le', required: true, index: true, admin: { date: DAY_TIME } },
    { name: 'replyDraft', type: 'textarea', label: 'Réponse proposée', admin: { description: 'À relire avant de publier. Jamais publiée seule.' } },
    { name: 'reply', type: 'textarea', label: 'Réponse' },
    { name: 'repliedAt', type: 'date', label: 'Répondu le', admin: { date: DAY_TIME } },
    {
      name: 'status',
      type: 'select',
      label: 'État',
      defaultValue: 'unanswered',
      options: [
        { value: 'unanswered', label: 'Sans réponse' },
        { value: 'answered', label: 'Répondu' },
        { value: 'later', label: 'Plus tard' },
      ],
      index: true,
    },
  ],
}
