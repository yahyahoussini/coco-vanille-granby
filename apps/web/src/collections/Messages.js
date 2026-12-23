import { isOwnerOrManager, nobody } from '../lib/access.js'
import { CHANNELS, DAY, LANGUAGES, hiddenFromOwner } from './avance.js'

// Outbound texts and emails (transactional vs commercial, CASL), with delivery status. Only server code queues
// them (lib/messaging/queue.js, which sets `kind` from the template); nobody writes one over REST.
export const Messages = {
  slug: 'messages',
  // « Messages » alone would read as the visitors' messages (Studio › Messages).
  labels: { singular: 'Texto ou courriel envoyé', plural: 'Textos et courriels envoyés' },
  admin: { useAsTitle: 'template', group: 'Système', hidden: hiddenFromOwner },
  access: { read: isOwnerOrManager, create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: 'channel', type: 'select', label: 'Envoyé par', options: CHANNELS, required: true },
    {
      name: 'kind',
      type: 'select',
      label: 'Type',
      options: [
        { value: 'transactional', label: 'Suivi de commande' },
        { value: 'commercial', label: 'Promotion' },
      ],
      defaultValue: 'transactional',
    },
    { name: 'template', type: 'text', label: 'Modèle', required: true },
    { name: 'to', type: 'text', label: 'Destinataire', required: true },
    { name: 'language', type: 'select', label: 'Langue', defaultValue: 'fr', options: LANGUAGES },
    { name: 'subject', type: 'text', label: 'Sujet' },
    { name: 'body', type: 'textarea', label: 'Texte', admin: { description: 'Texte du texto, ou version texte du courriel.' } },
    { name: 'html', type: 'textarea', admin: { hidden: true } },
    // Calendar file and other attachments: [{ filename, contentType, content }]
    { name: 'attachments', type: 'json', admin: { hidden: true } },
    { name: 'order', type: 'relationship', relationTo: 'orders', label: 'Commande' },
    { name: 'request', type: 'relationship', relationTo: 'requests', label: 'Demande de gâteau' },
    { name: 'sendAfter', type: 'date', label: 'Part après le', admin: { date: DAY, description: 'Part après la fenêtre « Annuler ».' } },
    {
      name: 'status',
      type: 'select',
      label: 'État',
      defaultValue: 'queued',
      options: [
        { value: 'queued', label: 'En attente' },
        { value: 'sending', label: 'En cours d’envoi' },
        // « Annuler » in time, or never sent: « Erreur » then gives the worker's reason (no sending service connected…).
        { value: 'cancelled', label: 'Annulé ou pas parti' },
        { value: 'sent', label: 'Envoyé' },
        { value: 'delivered', label: 'Reçu' },
        { value: 'failed', label: 'Échec' },
      ],
      index: true,
    },
    { name: 'providerId', type: 'text', label: 'Numéro chez le fournisseur' },
    { name: 'attempts', type: 'number', label: 'Essais', defaultValue: 0 },
    { name: 'error', type: 'text', label: 'Erreur' },
    { name: 'sentAt', type: 'date', label: 'Envoyé le', admin: { date: DAY } },
    { name: 'segments', type: 'number', label: 'Parties du texto', admin: { description: 'Une seule, idéalement.' } },
  ],
}
