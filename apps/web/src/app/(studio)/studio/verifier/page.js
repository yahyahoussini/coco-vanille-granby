import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { studioAuth, safeBack } from '@/lib/studio/session'
import { PasskeyStepUp } from '@/components/studio/Passkey'
import { NoteKeyUse } from '../connexion/OtherWays'

export const metadata = { title: 'Confirmer que c’est vous · Coco Studio' }
export const dynamic = 'force-dynamic'

const ERRORS = {
  'mot-de-passe': 'Mot de passe incorrect.',
  code: 'Code de secours incorrect ou déjà utilisé.',
  trop: 'Trop d’essais. Réessayez dans 10 minutes.',
  origine: 'La page a expiré. Réessayez.',
  cle: 'Face ID ou l’empreinte n’a pas été accepté.',
}

// Step-up before money, prices, allergens, taxes and people (16b §4 #4): valid 5 minutes.
// Says why, that nothing typed is lost (ActionForm keeps the draft) and what comes next, so nobody fears starting over.
export default async function Verifier({ searchParams }) {
  const q = (await searchParams) || {}
  const { payload, user } = await studioAuth(await headers())
  const back = safeBack(typeof q.retour === 'string' ? q.retour : '/', '/')
  if (!user) redirect(`/connexion/?retour=${encodeURIComponent(back)}`)
  const error = ERRORS[q.erreur]
  const passkeys = (await payload.findByID({ collection: 'users', id: user.id, depth: 0, overrideAccess: true, showHiddenFields: true })).passkeys
  // Own password comes from a link in Réglages, not from a form: nothing was typed yet, and « Retour » goes back there, not to the page behind the check.
  const fromLink = back.startsWith('/admin')
  return (
    <main className="st-auth" id="contenu">
      <h1>Confirmer que c’est vous</h1>
      <p className="st-lead">Les prix, les allergènes, les taxes, les remboursements et les comptes sont protégés : Studio vérifie qui fait le changement.</p>
      <p className="st-lead">{fromLink ? 'Ensuite, vous arrivez à la page demandée.' : 'Ce que vous avez tapé est gardé, sauf un NIP ou une clé : vous revenez à la même page, il ne reste qu’à appuyer sur Enregistrer.'} Studio ne redemande rien pendant 5 minutes.</p>
      {error && (
        <div className="error-summary" tabIndex={-1}>
          {error}
        </div>
      )}
      {Array.isArray(passkeys) && passkeys.length > 0 && (
        <NoteKeyUse>
          <PasskeyStepUp back={back} />
        </NoteKeyUse>
      )}
      <form method="post" action="/svc/verifier/" className="card">
        <input type="hidden" name="retour" value={back} />
        <div className="field">
          <label htmlFor="password">Mot de passe de {user.name}</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <button className="btn btn-primary" type="submit">
          Confirmer
        </button>
      </form>
      <details className="card">
        <summary className="btn btn-text">Utiliser un code de secours</summary>
        <form method="post" action="/svc/verifier/">
          <input type="hidden" name="retour" value={back} />
          <div className="field">
            <label htmlFor="code">Code de secours (10 caractères)</label>
            <input id="code" name="code" type="text" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} required />
          </div>
          <button className="btn" type="submit">
            Confirmer avec le code
          </button>
        </form>
      </details>
      <p>
        <a href={fromLink ? '/plus/reglages/' : back}>Retour</a>
      </p>
    </main>
  )
}
