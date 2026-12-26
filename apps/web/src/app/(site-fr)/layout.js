import '@fontsource-variable/fraunces/soft.css'
import '@fontsource-variable/inter'
import { SITE_ORIGIN } from '@/lib/routes'
import { FoldScript } from '@/components/site/FoldScript'
import { SiteCodes } from '@/components/site/SiteCodes'
import { PageVeil } from '@/components/site/PageVeil'
import '@/styles/site.css'
import '@/styles/content.css'
import '@/styles/journal.css'
import '@/styles/home.css'
import '@/styles/catalogue.css'
import '@/styles/motion.css'
import '@/styles/visual.css'

// Icons: the round logo (public/brand), one favicon link for Google and the tabs (audit: favicon link).
export const metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  icons: {
    icon: [
      { url: '/brand/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/brand/logo-badge-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/brand/apple-touch-icon.png',
  },
}
export const viewport = { themeColor: '#FAF4E8', width: 'device-width', initialScale: 1 }

// Root layout for the fr site: <html lang="fr-CA"> (v1 L2); html.js is set before paint, by a real inline script in the head (FoldScript.js; suppressHydrationWarning).
export default function Layout({ children }) {
  return (
    <html lang="fr-CA" suppressHydrationWarning>
      <head>
        <FoldScript />
        <SiteCodes />
      </head>
      <body>
        {children}
        <PageVeil />
      </body>
    </html>
  )
}
