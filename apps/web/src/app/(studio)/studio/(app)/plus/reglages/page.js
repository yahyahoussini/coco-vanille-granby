import { studioPage } from '@/lib/studio/guard'
import { ROLE_LABELS, PIN_ROLES } from '@/lib/studio/roles'
import { DEVICE_LABELS } from '@/lib/studio/audit'
import { ActionForm } from '@/components/studio/ActionForm'
import { Flash } from '@/components/studio/Flash'
import { ShopSettings } from '@/components/studio/settings/ShopSettings'
import { PushToggle } from '@/components/studio/PushToggle'
import { vapidKeys } from '@/lib/studio/push'
import { PasskeySettings } from '@/components/studio/settings/PasskeySettings'

export const metadata = { title: 'Réglages · Coco Studio' }

const BACK = '/plus/reglages/'

// Plus › Réglages (16 §8.1): this device, the team and their PINs, the Comptoir closure permission,
// the owner's settings and sign-in keys.
export default async function Reglages({ searchParams }) {
  const ctx = await studioPage('reglages')
  const { payload, user, device } = ctx
  const owner = user.role === 'proprietaire'
  // Counter staff on the shared tablet could switch tablet mode off for everyone: /qui/ then refuses NIPs until someone with an email signs in.
  const deviceLocked = device?.shared && user.role === 'comptoir'
  // The roles that can open « Réglages techniques » (lib/access.js isEditor), where a person's own password lives.
  const ownPassword = ['proprietaire', 'gerant', 'agence', 'traduction'].includes(user.role)
  let team = []
  let withPin = new Set()
  if (owner) {
    team = (await payload.find({ collection: 'users', sort: 'name', limit: 50, depth: 0, ...ctx.as })).docs
    const pins = await payload.find({ collection: 'users', where: { pinHash: { exists: true } }, limit: 50, depth: 0, overrideAccess: true, select: { name: true } })
    withPin = new Set(pins.docs.map((d) => String(d.id)))
  }
  return (
    <>
      <div className="st-head">
        <h1>Réglages</h1>
      </div>
      <Flash ctx={ctx} searchParams={searchParams} back={BACK} />

      {ctx.can('push.subscribe') && (
        <section aria-labelledby="alertes" id="alertes-section">
          <h2 id="alertes">Alertes de commandes</h2>
          <div className="card">
            <p>Une notification sur ce téléphone, cette tablette ou cet ordinateur à chaque réservation, à chaque demande de gâteau et quand un visiteur écrit sur le site, même quand Studio est fermé.</p>
            <PushToggle publicKey={vapidKeys()?.publicKey || null} />
          </div>
        </section>
      )}

      <section aria-labelledby="moi">
        <h2 id="moi">Vous et cet appareil</h2>
        <div className="card">
          <p>
            <strong>{user.name}</strong> · {ROLE_LABELS[user.role]}
          </p>
          <p className="meta">Cet appareil : {DEVICE_LABELS[device?.kind] || 'non indiqué'}{device?.shared ? ' (partagé · changement de personne par NIP)' : ''}</p>
          {!deviceLocked && (
            <form method="post" action="/svc/appareil/">
              <input type="hidden" name="back" value={BACK} />
              <fieldset className="field">
                <legend>Cet appareil est…</legend>
                <div className="choices">
                  {[
                    ['telephone', 'Mon téléphone'],
                    ['tablette', 'La tablette de la boutique'],
                    ['ordinateur', 'Un ordinateur'],
                  ].map(([v, l]) => (
                    <label className="choice" key={v}>
                      <input type="radio" name="appareil" value={v} defaultChecked={(device?.kind || 'telephone') === v} />
                      <span>{l}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <button className="btn" type="submit">
                Enregistrer l’appareil
              </button>
            </form>
          )}
          {ownPassword && (
            <div style={{ marginBlockStart: '0.75rem' }}>
              <a className="btn" href="/verifier/?retour=/admin/account">
                Changer mon mot de passe
              </a>
              <p className="meta">Studio confirme d’abord que c’est vous, puis ouvre votre compte : touchez « Changer le mot de passe ».</p>
            </div>
          )}
          <div className="btn-row" style={{ marginBlockStart: '0.75rem' }}>
            {device?.shared && (
              <a className="btn" href="/qui/">
                Changer de personne
              </a>
            )}
            <form method="post" action="/svc/deconnexion/">
              <button className="btn" type="submit">
                Se déconnecter
              </button>
            </form>
          </div>
        </div>
      </section>

      {owner && (
        <section aria-labelledby="equipe">
          <h2 id="equipe">L’équipe et les NIP</h2>
          <p className="meta">Sur la tablette partagée, chaque personne choisit son nom et tape son NIP à 4 chiffres. Changer un NIP ou un compte demande de confirmer que c’est vous.</p>
          {team.map((p) => (
            <div className="card" key={p.id}>
              <div className="card-head">
                <h3>{p.name}</h3>
                <span className="tag" data-tone={p.active === false ? 'bad' : 'ok'}>
                  {p.active === false ? '× Désactivé' : `✓ ${ROLE_LABELS[p.role]}`}
                </span>
              </div>
              <p className="meta">{!PIN_ROLES.includes(p.role) ? 'Connexion par Face ID, empreinte ou mot de passe (pas de NIP)' : withPin.has(String(p.id)) ? 'NIP enregistré' : 'Pas de NIP (ne peut pas prendre la tablette)'}</p>
              {PIN_ROLES.includes(p.role) && (
                <ActionForm type="users.pin" fields={{ userId: p.id }} back={BACK} className="btn-row">
                  <label className="sr-only" htmlFor={`pin-${p.id}`}>
                    Nouveau NIP de {p.name}
                  </label>
                  <input id={`pin-${p.id}`} name="pin" className="code" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} autoComplete="new-password" placeholder="••••" required />
                  <button className="btn" type="submit">
                    {withPin.has(String(p.id)) ? 'Changer le NIP' : 'Donner un NIP'}
                  </button>
                </ActionForm>
              )}
              <div className="btn-row" style={{ marginBlockStart: '0.5rem' }}>
                {p.role === 'comptoir' && (
                  <ActionForm type="settings.mayClose" fields={{ userId: p.id, mayClose: p.mayClose ? 'false' : 'true' }} back={BACK}>
                    <button className="btn btn-text" type="submit">
                      {p.mayClose ? 'Retirer la permission de fermer la boutique' : 'Permettre de fermer la boutique'}
                    </button>
                  </ActionForm>
                )}
                {String(p.id) !== String(user.id) && (
                  <ActionForm type="users.active" fields={{ userId: p.id, active: p.active === false ? 'true' : 'false' }} back={BACK} style={{ flex: '1 1 100%' }}>
                    {p.active !== false && <p className="meta">Ça va fermer sa session et lui retirer l’accès à Studio. « Réactiver » le lui redonne.</p>}
                    <button className="btn btn-text" type="submit">
                      {p.active === false ? 'Réactiver' : 'Désactiver le compte'}
                    </button>
                  </ActionForm>
                )}
              </div>
            </div>
          ))}
          <details className="card">
            <summary className="btn">Ajouter une personne</summary>
            <ActionForm type="users.create" back={BACK} className="person-form" resetOnDone>
              <div className="field">
                <label htmlFor="new-name">Prénom</label>
                <input id="new-name" name="name" type="text" autoComplete="off" autoCorrect="off" spellCheck={false} required />
              </div>
              <fieldset className="field">
                <legend>Rôle</legend>
                <div className="choices">
                  <label className="choice">
                    <input type="radio" name="role" value="comptoir" defaultChecked />
                    <span>Comptoir</span>
                  </label>
                  <label className="choice">
                    <input type="radio" name="role" value="gerant" />
                    <span>Gérant·e</span>
                  </label>
                </div>
                <span className="hint if-manager">Pour changer un prix, un·e gérant·e doit confirmer avec son mot de passe, et Studio n’en crée pas : donnez-lui-en un dans « Réglages techniques » › Équipe, juste après l’ajout.</span>
              </fieldset>
              <div className="field">
                <label htmlFor="new-pin">NIP à 4 chiffres</label>
                <input id="new-pin" name="pin" className="code" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} autoComplete="new-password" required />
              </div>
              <button className="btn btn-primary" type="submit">
                Ajouter
              </button>
            </ActionForm>
          </details>
        </section>
      )}

      <ShopSettings ctx={ctx} back={BACK} />
      <PasskeySettings ctx={ctx} />
    </>
  )
}
