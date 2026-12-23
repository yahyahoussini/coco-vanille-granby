import { isOwnerOrAgency, isEditor } from '../lib/access.js'
import { auditHooks } from '../lib/studio/audit.js'
import { POST_CATEGORIES, CATEGORY_LABELS, POST_PHOTO_KEYS, MAX_SOURCES, slugError, relatedError } from '../lib/journal.js'
import { DAY, TECHNICAL } from './avance.js'

// Journal posts (docs/17 §6): French first, published per language (state, stateEn), public from 6 h on their day
// (lib/journal.js). No Payload drafts on purpose: a toggle such as « Retirer l’anglais » is a plain write, and with
// drafts a plain write would publish whatever half-written French draft is stored. Completeness is checked by
// lib/journal.js checkPost when a post is published (Studio) or seeded, not field by field here.
const EDITORS = ['proprietaire', 'gerant', 'agence', 'traduction']
// Public reads: published and due only (REST lives on the admin host, but a scheduled post stays private there too).
const readPosts = ({ req: { user } }) =>
  EDITORS.includes(user?.role) ? true : { and: [{ state: { equals: 'published' } }, { publishedAt: { less_than_equal: new Date().toISOString() } }] }
// Traduction writes English only, in « Avancé » too (Studio's actions check the same rule).
const notTranslation = ({ req: { user } }) => user?.role !== 'traduction'
const englishOrNotTranslation = ({ req }) => req.user?.role !== 'traduction' || req.locale === 'en'

const slugRule = (value, { req } = {}) => {
  if (!value) return req?.locale === 'fr' ? 'Adresse du billet requise en français.' : true
  return slugError(value) || true
}
const relatedRule = (value) => relatedError(value) || true
const local = { access: { update: englishOrNotTranslation, create: englishOrNotTranslation } }
const shared = { access: { update: notTranslation, create: notTranslation } }

export const Posts = {
  slug: 'posts',
  labels: { singular: 'Billet du Journal', plural: 'Journal' },
  admin: { useAsTitle: 'title', group: 'Contenu', defaultColumns: ['title', 'category', 'publishedAt', 'state', 'stateEn'] },
  // History without Payload drafts. Rollback lives in « Avancé » › Versions.
  versions: { maxPerDoc: 50 },
  access: { read: readPosts, create: isOwnerOrAgency, update: isEditor, delete: isOwnerOrAgency },
  hooks: { ...auditHooks('posts') },
  fields: [
    { name: 'key', type: 'text', label: 'Code interne', required: true, unique: true, index: true, ...shared, admin: { className: TECHNICAL, description: 'Identifiant fixe : ne pas changer.' } },
    // Not "status": Content.js (collides with Payload's _status enum if drafts are ever turned on).
    { name: 'state', type: 'select', label: 'État en français', required: true, defaultValue: 'draft', ...shared, options: [{ value: 'draft', label: 'Brouillon' }, { value: 'published', label: 'Publié (français)' }] },
    { name: 'stateEn', type: 'select', label: 'État en anglais', required: true, defaultValue: 'draft', ...shared, options: [{ value: 'draft', label: 'Brouillon' }, { value: 'published', label: 'Publié (anglais)' }] },
    { name: 'category', type: 'select', label: 'Sujet', required: true, options: POST_CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS.fr[value] })), ...shared },
    { name: 'publishedAt', type: 'date', label: 'Date de publication', required: true, index: true, ...shared, admin: { date: DAY, description: 'Jour de publication : le billet paraît ce jour-là à 6 h (heure de Granby).' } },
    { name: 'photo', type: 'text', label: 'Illustration', required: true, ...shared, admin: { className: TECHNICAL }, validate: (v) => (POST_PHOTO_KEYS.includes(v) ? true : 'Photo d’illustration inconnue.') },
    { name: 'hero', type: 'upload', relationTo: 'media', label: 'Photo de la boutique', ...shared, admin: { description: 'Remplace l’illustration (consentement des personnes visibles).' } },
    { name: 'related', type: 'text', label: 'Billets liés', hasMany: true, ...shared, admin: { className: TECHNICAL }, validate: relatedRule },
    {
      name: 'sources',
      type: 'array',
      label: 'Sources',
      labels: { singular: 'Source', plural: 'Sources' },
      // A source per fact: a walk through downtown or the allergens list cites up to 16 (lib/journal.js MAX_SOURCES).
      minRows: 1,
      maxRows: MAX_SOURCES,
      ...shared,
      fields: [
        { name: 'label', type: 'text', label: 'Nom de la source', required: true },
        { name: 'url', type: 'text', label: 'Adresse', required: true, validate: (v) => (/^https:\/\/[^\s]+$/.test(v || '') ? true : 'Adresse https:// complète.') },
        // Text, not date: "YYYY-MM-DD" exactly as written, never shifted by a time zone.
        { name: 'date', type: 'text', label: 'Date', required: true, admin: { description: 'AAAA-MM-JJ' }, validate: (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? true : 'AAAA-MM-JJ.') },
      ],
    },
    { name: 'author', type: 'select', label: 'Signature', defaultValue: 'equipe', options: [{ value: 'equipe', label: 'L’équipe de Pâtisserie Coco Vanille' }], ...shared },
    { name: 'slug', type: 'text', label: 'Adresse du billet', localized: true, unique: true, index: true, validate: slugRule, ...local, admin: { className: TECHNICAL } },
    { name: 'title', type: 'text', label: 'Titre', localized: true, ...local, admin: { description: 'Moins de 60 caractères.' } },
    { name: 'description', type: 'textarea', label: 'Description pour Google', localized: true, ...local, admin: { description: '140 à 160 caractères.' } },
    { name: 'h1', type: 'text', label: 'Grand titre sur la page', localized: true, ...local },
    { name: 'answer', type: 'textarea', label: 'Réponse courte', localized: true, ...local, admin: { description: '40 à 60 mots : Pâtisserie Coco Vanille ou Granby, et un fait daté et sourcé.' } },
    {
      name: 'sections',
      type: 'array',
      label: 'Sections',
      labels: { singular: 'Section', plural: 'Sections' },
      localized: true,
      maxRows: 6,
      ...local,
      fields: [
        { name: 'heading', type: 'text', label: 'Titre de la section', required: true },
        { name: 'answer', type: 'textarea', label: 'Réponse', required: true },
        { name: 'body', type: 'textarea', label: 'Suite du texte' },
        { name: 'list', type: 'array', label: 'Liste', labels: { singular: 'Élément', plural: 'Éléments' }, fields: [{ name: 'item', type: 'text', label: 'Élément', required: true }] },
      ],
    },
    { name: 'faq', type: 'array', label: 'Questions fréquentes', labels: { singular: 'Question', plural: 'Questions' }, localized: true, maxRows: 8, ...local, fields: [{ name: 'question', type: 'text', label: 'Question', required: true }, { name: 'answer', type: 'textarea', label: 'Réponse', required: true }] },
    { name: 'changeNote', type: 'text', label: 'Note de changement', localized: true, ...local },
    // Server-written stamps (Studio actions, worker, seed): never typed.
    { name: 'contentUpdatedAt', type: 'date', label: 'Contenu mis à jour le', ...shared, admin: { date: DAY, readOnly: true, description: 'Dernier changement important (date « Mis à jour »).' } },
    { name: 'releasedAt', type: 'date', label: 'Première parution en français', ...shared, admin: { date: DAY, readOnly: true, description: 'À partir de là, l’adresse est fixée.' } },
    { name: 'releasedEnAt', type: 'date', label: 'Première parution en anglais', ...shared, admin: { date: DAY, readOnly: true } },
    { name: 'enReviewNeeded', type: 'checkbox', label: 'Anglais à revoir', defaultValue: false, ...shared, admin: { readOnly: true } },
    { name: 'seedHash', type: 'text', ...shared, admin: { hidden: true } },
  ],
}
