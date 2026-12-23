import { studioPage } from '@/lib/studio/guard'
import { canSee } from '@/lib/studio/roles'

export const metadata = { title: 'Plus · Coco Studio' }

// Plus (16 §2.1): everything that is not a daily tab, filtered by role, by what the owner is there to do.
const GROUPS = [
  [
    'tous-les-jours',
    'Tous les jours',
    [
      ['messages', '/messages/', 'Messages du site', '« Écrivez-nous » : répondre aux visiteurs'],
      ['vitrine', '/vitrine/', 'Vitrine', 'Épuisé, photo du jour'],
      ['boutique', '/boutique/', 'Boutique & heures', 'Fermeture, délai, pause, heures, commande en ligne'],
      ['question', '/plus/question/', 'Noter une question de client', 'Pour la FAQ du site'],
    ],
  ],
  [
    'carte-et-site',
    'Ma carte et mon site',
    [
      ['produits', '/plus/produits/', 'Produits', 'Ajouter, formats, prix, photos, allergènes, taxes'],
      ['faits', '/plus/faits/', 'Infos du site à compléter', 'Les réponses du site à vérifier, par sujet'],
      ['journal', '/plus/journal/', 'Journal', 'Billets du site : écrire, traduire, programmer'],
      ['plateformes', '/plus/plateformes/', 'Google, Pinterest et Meta', 'Leur prouver que le site est à vous : coller un code'],
    ],
  ],
  [
    'argent-et-chiffres',
    'Argent et chiffres',
    [
      ['paiement', '/plus/paiement/', 'Paiement', 'À la cueillette, en ligne : connecter Stripe'],
      ['semaine', '/semaine/', 'Cette semaine', 'La semaine en chiffres et ce qui reste à faire'],
    ],
  ],
  [
    'mon-compte',
    'Mon compte',
    [
      ['reglages', '/plus/reglages/', 'Réglages', 'Alertes, appareil, mot de passe'],
      ['plus', '/plus/aide/', 'Aide', 'Comment faire, à qui demander'],
    ],
  ],
  ['agence', 'Pour l’agence', [['agence', '/agence/', 'Rapports et système', 'En lecture seule']]],
]

// The owner has more on these screens than the team: only the owner reads that.
const OWNER_HINTS = { reglages: 'Alertes, appareil, mot de passe, équipe et NIP', plus: 'Par où commencer, comment faire, à qui demander' }

export default async function Plus() {
  const { user, payload } = await studioPage('plus')
  // « Écrivez-nous » (Studio › Messages): conversations with unread visitor messages, also the « Plus » tab badge.
  const unread = canSee(user, 'messages') ? ((await payload.count({ collection: 'conversations', where: { unreadForShop: { greater_than: 0 } }, overrideAccess: true }).catch(() => null))?.totalDocs ?? 0) : 0
  // Answers the owner has not checked yet (the proposals of lib/facts-proposals.js).
  const toCheck = canSee(user, 'faits') ? ((await payload.count({ collection: 'site-facts', where: { proposed: { equals: true } }, overrideAccess: true }).catch(() => null))?.totalDocs ?? 0) : 0
  const advanced = ['proprietaire', 'gerant', 'agence'].includes(user.role)
  return (
    <>
      <div className="st-head">
        <h1>Plus</h1>
      </div>
      {GROUPS.map(([id, title, links]) => {
        const shown = links.filter(([screen]) => canSee(user, screen))
        const withAdvanced = id === 'agence' && advanced
        if (!shown.length && !withAdvanced) return null
        return (
          <section key={id} aria-labelledby={`plus-${id}`}>
            <h2 id={`plus-${id}`}>{title}</h2>
            <ul className="nav-list">
              {shown.map(([key, href, label, hint]) => (
                <li key={key}>
                  <a href={href}>
                    <span>
                      {label}
                      {key === 'messages' && unread > 0 && (
                        <span className="badge">
                          {unread}
                          <span className="sr-only"> non lus</span>
                        </span>
                      )}
                      {key === 'faits' && toCheck > 0 && (
                        <span className="badge">
                          {toCheck}
                          <span className="sr-only"> à vérifier</span>
                        </span>
                      )}
                      <small>{OWNER_HINTS[key] && user.role === 'proprietaire' ? OWNER_HINTS[key] : hint}</small>
                    </span>
                    <span aria-hidden="true">›</span>
                  </a>
                </li>
              ))}
              {withAdvanced && (
                <li>
                  <a href="/admin">
                    <span>
                      Réglages techniques
                      <small>Pages, FAQ, traductions, médias, registre des changements</small>
                    </span>
                    <span aria-hidden="true">›</span>
                  </a>
                </li>
              )}
            </ul>
          </section>
        )
      })}
    </>
  )
}
