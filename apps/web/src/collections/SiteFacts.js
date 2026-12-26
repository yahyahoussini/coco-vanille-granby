import { isOwnerOrAgency, isTeam } from '../lib/access.js'
import { auditHooks } from '../lib/studio/audit.js'
import { DAY } from './avance.js'

// The owner's answers to the facts the site asks for (Studio › Plus › « Faits du site », lib/facts-catalog.js).
// One row per fact: its key in the catalog (or « autre:<langue>:<libellé> » for a slot the catalog does not
// know), the French answer and the English one. The public pages fill their [[FACT NEEDED]] slots from it
// (lib/data.js), so the copy written by the agency never has to be edited to add a fact. A row starts as a proposal
// (lib/facts-proposals.js, proposed: true) until a person keeps it or replaces it (verifiedAt, verifiedBy). Studio writes
// through its actions (role matrix, audit log); « Avancé » keeps owner and agency only.
export const SiteFacts = {
  slug: 'site-facts',
  labels: { singular: 'Réponse du site', plural: 'Réponses du site' },
  admin: { useAsTitle: 'key', group: 'Contenu', description: 'Ce que le site affiche quand un client pose une question. Le plus simple : Studio › Plus › Infos du site à compléter.' },
  access: { read: isTeam, create: isOwnerOrAgency, update: isOwnerOrAgency, delete: isOwnerOrAgency },
  hooks: auditHooks('site-facts'),
  fields: [
    { name: 'key', type: 'text', label: 'Code de la question', required: true, unique: true, index: true },
    { name: 'fr', type: 'textarea', label: 'Réponse en français', admin: { description: 'Telle qu’elle s’affiche dans la phrase.' } },
    { name: 'en', type: 'textarea', label: 'Réponse en anglais', admin: { description: 'Jamais plus que la réponse en français.' } },
    { name: 'proposed', type: 'checkbox', label: 'Réponse proposée', defaultValue: false, admin: { description: 'Réponse proposée par l’agence, pas encore vérifiée par la boutique.' } },
    { name: 'verifiedAt', type: 'date', label: 'Vérifiée le', admin: { date: DAY, readOnly: true } },
    { name: 'verifiedBy', type: 'relationship', relationTo: 'users', label: 'Vérifiée par', admin: { readOnly: true } },
    { name: 'enReview', type: 'checkbox', label: 'Anglais à revoir', defaultValue: false, admin: { description: 'La réponse française a changé et pas l’anglaise.' } },
  ],
}
