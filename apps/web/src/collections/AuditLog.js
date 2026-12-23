import { isOwnerOrAgency, nobody } from '../lib/access.js'
import { DAY_TIME, TECHNICAL } from './avance.js'

// Every state change carries person, device, time, before and after (16 AC9, G10). Read-only for everyone;
// the owner and the agency can read it. Studio writes it server-side (lib/studio/audit.js).
export const AuditLog = {
  slug: 'audit-log',
  labels: { singular: 'Entrée du registre', plural: 'Registre des changements' },
  // The sentence and the time say it all; the raw action name stays one tap away in « Colonnes ».
  admin: { useAsTitle: 'summary', group: 'Système', defaultColumns: ['summary', 'createdAt'] },
  access: { read: isOwnerOrAgency, create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: 'actor', type: 'relationship', relationTo: 'users', label: 'Personne' },
    { name: 'device', type: 'text', label: 'Appareil' },
    { name: 'ip', type: 'text', label: 'Adresse IP', admin: { className: TECHNICAL } },
    { name: 'action', type: 'text', label: 'Action', required: true, index: true },
    { name: 'entity', type: 'text', label: 'Type de fiche' },
    { name: 'entityId', type: 'text', label: 'Numéro de la fiche', index: true },
    { name: 'summary', type: 'text', label: 'Ce qui s’est passé', admin: { description: 'Phrase lisible : « Léa (tablette) a marqué … à 10 h 42 ».' } },
    { name: 'before', type: 'json', label: 'Avant', admin: { className: TECHNICAL } },
    { name: 'after', type: 'json', label: 'Après', admin: { className: TECHNICAL } },
    // The on-screen message can name a customer (« texto à Julie T. »): not for Agence (Loi 25 minimisation).
    { name: 'result', type: 'json', label: 'Réponse à l’écran', access: { read: ({ req: { user } }) => user?.role === 'proprietaire' }, admin: { className: TECHNICAL, description: 'Réponse renvoyée à l’écran (rejouée telle quelle pour une même clé).' } },
    // Idempotency key from the offline outbox: the same key never applies twice (16a §7 rule 3).
    { name: 'key', type: 'text', label: 'Clé unique', unique: true, index: true, admin: { className: TECHNICAL } },
    { name: 'undoUntil', type: 'date', label: 'Annulable jusqu’à', admin: { className: TECHNICAL, date: DAY_TIME } },
    { name: 'undoneAt', type: 'date', label: 'Annulé le', admin: { className: TECHNICAL, date: DAY_TIME } },
    { name: 'undoOf', type: 'text', label: 'Annule l’entrée', admin: { className: TECHNICAL, description: 'Entrée annulée par celle-ci (« Annuler »).' } },
  ],
}
