import { ROLES, hasRole, steppedUp, withStepUp } from '../lib/access.js'
import { auditHooks } from '../lib/studio/audit.js'

const ROLE_LABELS = { proprietaire: 'Propriétaire', gerant: 'Gérant·e', comptoir: 'Comptoir', agence: 'Agence', traduction: 'Traduction', integration: 'Intégration' }
const ownerOnly = ({ req: { user } }) => hasRole(user, 'proprietaire')
const hidden = { read: () => false, update: () => false }
// People (accounts, roles, access, passwords) need the owner and a fresh identity check, over REST and in
// « Avancé » as in Studio (16b §4 #4): a session opened on the shop tablet is not enough.
const ownerStepUp = withStepUp('proprietaire')
const changesPassword = (data) => Boolean(data && typeof data === 'object' && data.password)

// Studio users. Email + password is the base session (12 h); the owner adds a passkey (+ backup codes);
// counter staff switch with a 4-digit PIN on a shared device (16 §1.1, 16b §4). Studio writes the secret
// fields server-side with overrideAccess; nobody can read them back.
export const Users = {
  slug: 'users',
  labels: { singular: 'Personne', plural: 'Équipe' },
  admin: { useAsTitle: 'name', group: 'Système', defaultColumns: ['name', 'role', 'email', 'active'] },
  auth: {
    tokenExpiration: 60 * 60 * 12,
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    cookies: { sameSite: 'Lax', secure: process.env.NODE_ENV === 'production' },
  },
  access: {
    read: ({ req: { user } }) => (hasRole(user, 'proprietaire') ? true : user ? { id: { equals: user.id } } : false),
    create: ownerStepUp,
    update: ({ req, data }) => {
      const { user } = req
      if (!user) return false
      if (changesPassword(data) && !steppedUp(req)) return false
      return hasRole(user, 'proprietaire') ? true : { id: { equals: user.id } }
    },
    delete: ownerStepUp,
    // An advisory on 3.84.1: by default any logged-in user could unlock others (16b §4 #7).
    unlock: ownerOnly,
    // The first user (owner) is created by the seed or the Payload first-user screen.
    admin: ({ req: { user } }) => hasRole(user, 'proprietaire', 'gerant', 'agence', 'traduction'),
  },
  hooks: auditHooks('users'),
  fields: [
    { name: 'name', type: 'text', label: 'Nom', required: true, admin: { description: 'Prénom affiché sur la tablette (« Qui utilise la tablette? »).' } },
    // Role, active and mayClose: not on the owner's own record, where unticking « actif » would lock the shop out of its own account.
    {
      name: 'role',
      type: 'select',
      label: 'Rôle',
      required: true,
      defaultValue: 'comptoir',
      options: ROLES.map((value) => ({ value, label: ROLE_LABELS[value] || value })),
      access: { update: ownerStepUp },
      admin: { components: { Field: '/components/avance/NotOnOwnRecord.js#RoleNotOnOwnRecord' } },
    },
    // Nothing reads it: the screens are in French for everyone (payload.config.js i18n, Studio). The column stays for the seed.
    { name: 'uiLanguage', type: 'select', label: 'Langue de l’écran', defaultValue: 'fr', options: [{ value: 'fr', label: 'Français' }, { value: 'en', label: 'Anglais' }], admin: { hidden: true } },
    { name: 'active', type: 'checkbox', label: 'Compte actif', defaultValue: true, access: { update: ownerStepUp }, admin: { description: 'Décoché : la personne ne peut plus se connecter.', components: { Field: '/components/avance/NotOnOwnRecord.js#CheckboxNotOnOwnRecord' } } },
    // « Fermeture » for Comptoir only if the owner allows it (16 §2.2).
    { name: 'mayClose', type: 'checkbox', defaultValue: false, label: 'Peut fermer la boutique (Comptoir)', access: { update: ownerOnly }, admin: { components: { Field: '/components/avance/NotOnOwnRecord.js#CheckboxNotOnOwnRecord' } } },
    // scrypt hash of the 4-digit PIN for the shared-device switch (never the PIN itself).
    { name: 'pinHash', type: 'text', admin: { hidden: true }, access: hidden },
    { name: 'pinFailures', type: 'number', defaultValue: 0, admin: { hidden: true }, access: hidden },
    { name: 'pinLockedUntil', type: 'date', admin: { hidden: true }, access: hidden },
    // WebAuthn credentials [{ id, publicKey, counter, transports, label, createdAt, lastUsedAt }] and backup codes (hashes).
    { name: 'passkeys', type: 'json', admin: { hidden: true }, access: hidden },
    { name: 'backupCodes', type: 'json', admin: { hidden: true }, access: hidden },
  ],
}
