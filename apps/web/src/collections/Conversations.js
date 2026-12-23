import { nobody } from '../lib/access.js'
import { CHANNELS, DAY_TIME, LANGUAGES } from './avance.js'

// « Écrivez-nous »: the site's own chat (no third-party processor, Loi 25). A visitor's thread is reached only
// with their HttpOnly cookie, compared with `tokenHash` (lib/chat/token.js); nobody reads or writes it over REST
// or « Avancé ». The public route (/svc/clavardage/) and Studio › Messages (role check first, lib/studio/roles.js)
// read and write it server-side. No IP address is kept; the worker deletes a thread 90 days after its last
// message (worker/tasks.js).
export const Conversations = {
  slug: 'conversations',
  labels: { singular: 'Conversation', plural: 'Conversations' },
  admin: { useAsTitle: 'name', group: 'Système', defaultColumns: ['name', 'status', 'lastMessageAt'] },
  access: { read: nobody, create: nobody, update: nobody, delete: nobody },
  fields: [
    // SHA-256 of the visitor's secret; the secret itself lives only in their browser.
    { name: 'tokenHash', type: 'text', required: true, admin: { hidden: true } },
    { name: 'status', type: 'select', label: 'État', defaultValue: 'open', index: true, options: [
      { value: 'open', label: 'À répondre' },
      { value: 'answered', label: 'Répondu' },
      { value: 'closed', label: 'Réglé' },
    ] },
    { name: 'language', type: 'select', label: 'Langue', defaultValue: 'fr', options: LANGUAGES },
    { name: 'startedOnPath', type: 'text', label: 'Page de départ', admin: { description: 'Page du site d’où la personne a écrit (sans paramètres).' } },
    { name: 'name', type: 'text', label: 'Nom', maxLength: 60 },
    // E.164 phone or lower-case email (lib/chat/validate.js).
    { name: 'contact', type: 'text', label: 'Téléphone ou courriel', maxLength: 120 },
    { name: 'replyByConsent', type: 'checkbox', label: 'Réponse aussi par texto ou courriel', defaultValue: false, admin: { description: 'La personne a demandé la réponse aussi par texto ou courriel.' } },
    {
      name: 'messages',
      type: 'array',
      label: 'Messages',
      labels: { singular: 'Message', plural: 'Messages' },
      fields: [
        { name: 'from', type: 'select', label: 'De', required: true, options: [{ value: 'client', label: 'Client' }, { value: 'shop', label: 'Boutique' }] },
        { name: 'text', type: 'textarea', label: 'Texte', required: true, maxLength: 1000 },
        { name: 'at', type: 'date', label: 'Le', required: true, admin: { date: DAY_TIME } },
        // Who answered (shop messages); never shown on the site.
        { name: 'author', type: 'relationship', relationTo: 'users', label: 'Répondu par' },
        // A shop reply also sent by texto or courriel (the visitor asked for it).
        { name: 'relay', type: 'select', label: 'Aussi envoyé par', options: CHANNELS },
      ],
    },
    { name: 'lastMessageAt', type: 'date', label: 'Dernier message', index: true, admin: { date: DAY_TIME } },
    { name: 'unreadForShop', type: 'number', label: 'Non lus (boutique)', defaultValue: 0, index: true },
    { name: 'unreadForVisitor', type: 'number', label: 'Non lus (visiteur)', defaultValue: 0 },
  ],
}
