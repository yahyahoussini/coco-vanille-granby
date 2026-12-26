import { TECHNICAL } from '../../collections/avance.js'

// What the owner's « Réglages techniques » leave out: technical fields on existing records (collections/avance.js), the settings
// block of « Mon compte », which has nothing left to set with one language and one theme, and the developers' « API » tab.
const OWNER_CSS = `.collection-edit--is-editing .${TECHNICAL}, .payload-settings, .doc-tabs a[href*='/api'] { display: none; }`

// In the menu of « Réglages techniques » (Payload's admin): the way back to Studio. It renders on every screen of the admin, with
// the signed-in person, so the owner's stylesheet lives here too.
export function BackToStudio({ user }) {
  return (
    <>
      {user?.role === 'proprietaire' && <style>{OWNER_CSS}</style>}
      <a className="nav__link" href="/">
        <span className="nav__link-label">‹ Retour à Studio</span>
      </a>
    </>
  )
}

// The same way back above every screen: below 1440 px the menu starts closed, and on a phone Payload's own header has no room left
// (its language picker floats over whatever sits there). Studio's dark paper and its ink, so the person also sees they left Studio.
export function BackToStudioBar() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0 1rem', padding: '0 1rem', background: '#2e211a', color: '#f7f0e3' }}>
      {/* The menu keeps its « Se déconnecter » on screen under this bar. */}
      <style>{'.nav { block-size: calc(100dvh - 44px); }'}</style>
      <a href="/" style={{ display: 'inline-flex', alignItems: 'center', minBlockSize: '44px', color: 'inherit', fontWeight: 600, textDecoration: 'none' }}>
        ‹ Retour à Studio
      </a>
      <span style={{ color: '#d8c7b1' }}>Réglages techniques</span>
    </div>
  )
}
