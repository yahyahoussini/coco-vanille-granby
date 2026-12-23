// Shared words and display rules for Payload's admin (« Réglages techniques »). Display only: who may read or write, what the
// server validates and the database all stay as they are.

// Off the owner's menu: Studio has a better screen for these, or they are the agency's. Everyone else keeps them as before.
export const hiddenFromOwner = ({ user }) => user?.role === 'proprietaire'

// A field the owner never sees on an existing record (hidden by a stylesheet only the owner gets: components/avance/BackToStudio.js).
// Not admin.condition: on a required field it drops NOT NULL from the column, so a migration, and when false it switches off the
// field's validation on the server for that person, Studio's own writes included. Still shown when creating, where a required one
// would otherwise block the save with an error about a field nobody can see.
export const TECHNICAL = 'coco-technique'

export const LANGUAGES = [
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'Anglais' },
  { value: 'es', label: 'Espagnol' },
]

export const CHANNELS = [
  { value: 'sms', label: 'Texto' },
  { value: 'email', label: 'Courriel' },
]

export const PAYMENT_STATUSES = [
  { value: 'none', label: 'Aucun' },
  { value: 'pending', label: 'En attente' },
  { value: 'paid', label: 'Payé' },
  { value: 'failed', label: 'Échec' },
  { value: 'refunded', label: 'Remboursé' },
]

// The day before the month, as it is read here: 11/01/2026 would pass for January 11. Display only.
export const DAY = { pickerAppearance: 'dayOnly', displayFormat: 'd MMMM yyyy' }
export const DAY_TIME = { pickerAppearance: 'dayAndTime', displayFormat: "d MMMM yyyy, HH'h'mm" }
