import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { studioAuth, safeBack } from '@/lib/studio/session'
import { homeFor } from '@/lib/studio/roles'
import { PasskeyLogin } from '@/components/studio/Passkey'
import { OtherWays, NoteKeyUse } from './OtherWays'

export const metadata = { title: 'Se connecter · Coco Studio' }
export const dynamic = 'force-dynamic'

const ERRORS = {
  identifiants: 'Courriel ou mot de passe incorrect. Après 5 essais, le compte est bloqué 15 minutes.',
  verrouille: 'Trop d’essais : le compte est bloqué 15 minutes. La propriétaire peut le débloquer.',
  inactif: 'Ce compte est désactivé. Parlez-en à la propriétaire.',
  role: 'Ce compte n’a pas accès à Coco Studio.',
  vide: 'Indiquez le courriel et le mot de passe.',
  trop: 'Trop d’essais manqués depuis cet appareil. Réessayez dans 10 minutes.',
  origine: 'La page a expiré. Réessayez.',
  appareil: 'Cet appareil n’est pas la tablette partagée de la boutique. Connectez-vous avec votre courriel.',
  cle: 'Face ID ou l’empreinte n’a pas été accepté. Utilisez le mot de passe ou un code de secours.',
  code: 'Code de secours incorrect ou déjà utilisé.',
}

// Which pill starts checked. Phone or computer only labels the audit log, so a guess from the browser is safe. The shared
// tablet changes what the device does (PIN switch), so only a person ever chooses it; a device already remembered wins.
const startingKind = (remembered, userAgent) => remembered || (/Mobi|iPhone|iPod/i.test(userAgent || '') ? 'telephone' : 'ordinateur')

// Studio login (admin host): email + password, French first, big targets, labels above fields (16a A15).
// What most people need comes first; the device, the passkey and the backup code are there for those who need them.
export default async function Connexion({ searchParams }) {
  const q = (await searchParams) || {}
  const h = await headers()
  const { user, device } = await studioAuth(h)
  const back = safeBack(typeof q.retour === 'string' ? q.retour : '', '')
  if (user) redirect(back || homeFor(user))
  const error = ERRORS[q.erreur]
  const kind = startingKind(device?.kind, h.get('user-agent'))
  return (
    <main className="st-auth" id="contenu">
      <h1>Coco Studio</h1>
      <p className="st-lead">Pâtisserie Coco Vanille · outil de la boutique</p>
      {error && (
        <div className="error-summary" role="alert" tabIndex={-1}>
          {error}
        </div>
      )}
      <form method="post" action="/svc/connexion/" className="card">
        <input type="hidden" name="retour" value={back} />
        <div className="field">
          <label htmlFor="email">Courriel</label>
          <input id="email" name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
        </div>
        <div className="field">
          <label htmlFor="password">Mot de passe</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <button className="btn btn-primary" type="submit">
          Se connecter
        </button>
        <fieldset className="field st-appareil">
          <legend>Cet appareil</legend>
          <div className="choices">
            <label className="choice">
              <input type="radio" name="appareil" value="telephone" defaultChecked={kind === 'telephone'} />
              <span>Mon téléphone</span>
            </label>
            <label className="choice">
              <input type="radio" name="appareil" value="tablette" defaultChecked={kind === 'tablette'} />
              <span>Tablette de la boutique</span>
            </label>
            <label className="choice">
              <input type="radio" name="appareil" value="ordinateur" defaultChecked={kind === 'ordinateur'} />
              <span>Ordinateur</span>
            </label>
          </div>
          <span className="hint st-appareil-nip">Sur la tablette partagée, l’équipe change ensuite de personne avec un NIP à 4 chiffres.</span>
        </fieldset>
      </form>
      {device?.shared && (
        <p>
          <a className="btn" href="/qui/">
            Qui utilise la tablette?
          </a>
        </p>
      )}
      {/* A wrong code comes back to this page: the panel stays open so the next try is one tap away. */}
      <OtherWays open={q.erreur === 'code' || q.erreur === 'cle'}>
        <NoteKeyUse>
          <PasskeyLogin back={back} />
        </NoteKeyUse>
        <form method="post" action="/svc/connexion/" className="card">
          <p className="meta">Plus de Face ID ni d’empreinte? Utilisez un code de secours.</p>
          <input type="hidden" name="retour" value={back} />
          <div className="field">
            <label htmlFor="email-code">Courriel</label>
            <input id="email-code" name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
          </div>
          <div className="field">
            <label htmlFor="code">Code de secours</label>
            <input id="code" name="code" type="text" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} required />
          </div>
          <button className="btn" type="submit">
            Se connecter avec le code
          </button>
        </form>
      </OtherWays>
      <p className="meta">Mot de passe oublié? Équipe : demandez à la propriétaire. Propriétaire : appelez l’agence.</p>
      <p className="meta">La connexion dure 12 h.</p>
    </main>
  )
}
