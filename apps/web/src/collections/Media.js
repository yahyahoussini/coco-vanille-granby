import { anyone, isEditor } from '../lib/access.js'
import { DAY } from './avance.js'

// Real photos only (v1 L19). Alt text is written from visible facts, never invented.
export const Media = {
  slug: 'media',
  labels: { singular: 'Média', plural: 'Médias' },
  // The picture first: a list of photos is read by looking at them.
  admin: { useAsTitle: 'alt', group: 'Contenu', defaultColumns: ['filename', 'alt', 'credit', 'consent'] },
  // Comptoir adds the photo of the day through Studio (server-side), never through REST.
  access: { read: anyone, create: isEditor, update: isEditor, delete: isEditor },
  upload: {
    staticDir: 'media',
    mimeTypes: ['image/*'],
    formatOptions: { format: 'avif', options: { quality: 60 } },
    imageSizes: [
      { name: 'card', width: 640, height: 800, position: 'centre', formatOptions: { format: 'avif', options: { quality: 55 } } },
      { name: 'hero', width: 1600, formatOptions: { format: 'avif', options: { quality: 55 } } },
      { name: 'og', width: 1200, height: 630, position: 'centre', formatOptions: { format: 'jpeg', options: { quality: 80 } } },
    ],
  },
  fields: [
    { name: 'alt', type: 'text', label: 'Ce qu’on voit sur la photo', required: true, localized: true, admin: { description: 'Une phrase, à partir de ce qui est visible. Pour les personnes qui ne voient pas l’image.' } },
    { name: 'takenAt', type: 'date', label: 'Date de la photo', admin: { date: DAY } },
    { name: 'credit', type: 'text', label: 'Crédit photo' },
    { name: 'consent', type: 'checkbox', label: 'Consentement des personnes visibles', defaultValue: false },
  ],
}
