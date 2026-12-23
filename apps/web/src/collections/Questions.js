import { isOwnerOrAgency, isTeam } from '../lib/access.js'
import { auditHooks } from '../lib/studio/audit.js'
import { LANGUAGES } from './avance.js'

// « Noter une question de client » → agency FAQ queue (AEO loop).
export const Questions = {
  slug: 'questions',
  labels: { singular: 'Question de client', plural: 'Questions de clients' },
  admin: { useAsTitle: 'text', group: 'Contenu' },
  access: { read: isTeam, create: isTeam, update: isOwnerOrAgency, delete: isOwnerOrAgency },
  hooks: auditHooks('questions'),
  fields: [
    { name: 'text', type: 'textarea', label: 'Question', required: true },
    { name: 'language', type: 'select', label: 'Langue', defaultValue: 'fr', options: LANGUAGES },
    {
      name: 'source',
      type: 'select',
      label: 'Posée',
      defaultValue: 'comptoir',
      options: [
        { value: 'comptoir', label: 'Au comptoir' },
        { value: 'telephone', label: 'Au téléphone' },
        { value: 'instagram', label: 'Sur Instagram' },
        { value: 'courriel', label: 'Par courriel' },
        { value: 'avis', label: 'Dans un avis' },
      ],
    },
    {
      name: 'status',
      type: 'select',
      label: 'État',
      defaultValue: 'new',
      options: [
        { value: 'new', label: 'Nouvelle' },
        { value: 'answered_on_site', label: 'Répondue sur le site' },
        { value: 'ignored', label: 'Mise de côté' },
      ],
    },
  ],
}
