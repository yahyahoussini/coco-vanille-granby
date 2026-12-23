import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildConfig } from 'payload'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { fr } from '@payloadcms/translations/languages/fr'
import sharp from 'sharp'
import { collections } from './collections/index.js'
import { globals } from './globals/index.js'
import { cocoEmailAdapter } from './lib/messaging/payload-email.js'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const adminOrigin = process.env.ADMIN_ORIGIN || 'http://admin.localhost:3000'

export default buildConfig({
  serverURL: adminOrigin,
  admin: {
    user: 'users',
    meta: { titleSuffix: ' · Coco Studio (Réglages techniques)' },
    // One look, like Studio: no theme picker in « Mon compte ».
    theme: 'light',
    // Day before month and a 24-hour clock, as dates are read here (Payload's default reads « novembre 4 2026, 5:14 PM »).
    dateFormat: "d MMMM yyyy, HH'h'mm",
    importMap: { baseDir: path.resolve(dirname) },
    // Above every screen too: below 1440 px the menu starts closed, and the way back must not hide behind it.
    components: { afterNavLinks: ['/components/avance/BackToStudio.js#BackToStudio'], header: ['/components/avance/BackToStudio.js#BackToStudioBar'] },
  },
  // Payload's own admin and REST API live on the admin host only (proxy.js).
  cors: [adminOrigin],
  csrf: [adminOrigin],
  collections,
  globals,
  editor: lexicalEditor(),
  // Same delivery adapter as the shop's messages: SES in production, a log in development (lib/messaging).
  email: cocoEmailAdapter,
  localization: {
    locales: [
      { code: 'fr', label: 'Français' },
      { code: 'en', label: 'English' },
      { code: 'es', label: 'Español' },
    ],
    defaultLocale: 'fr',
    // No silent fallback: a missing EN/ES field must show, not borrow French.
    fallback: false,
  },
  // French only, whatever language the browser asks for: the field labels are French, so an English browser would get a mix.
  // Québec words where Payload says it the French way.
  i18n: {
    supportedLanguages: { fr },
    fallbackLanguage: 'fr',
    translations: {
      fr: {
        general: {
          email: 'Courriel',
          emailAddress: 'Adresse courriel',
          createNew: 'Ajouter',
          createNewLabel: 'Ajouter : {{label}}',
          creatingNewLabel: 'Ajout : {{label}}',
          createdAt: 'Créé le',
          edit: 'Modifier',
          save: 'Enregistrer',
          locale: 'Langue du contenu',
          locales: 'Langues du contenu',
          payloadSettings: 'Préférences',
        },
        fields: { addNew: 'Ajouter', addNewLabel: 'Ajouter : {{label}}', uploadNewLabel: 'Ajouter : {{label}}', chooseFromExisting: 'Choisir parmi les existants' },
        upload: { bulkUpload: 'Ajouter plusieurs fichiers' },
        authentication: { forceUnlock: 'Débloquer ce compte' },
      },
    },
  },
  secret: process.env.PAYLOAD_SECRET || '',
  db: postgresAdapter({
    // Explicit size, and a wait that ends: a query that cannot get a connection in 15 s fails instead of
    // hanging the process (ordering/context.js keeps the booking lock from holding more than one).
    pool: { connectionString: process.env.DATABASE_URI || '', max: 10, connectionTimeoutMillis: 15_000 },
    // Dev pushes schema automatically; production uses committed migrations.
    push: process.env.NODE_ENV !== 'production',
    migrationDir: path.resolve(dirname, 'migrations'),
  }),
  sharp,
  // JavaScript project: no generated payload-types.ts.
  typescript: { autoGenerate: false },
  telemetry: false,
})
