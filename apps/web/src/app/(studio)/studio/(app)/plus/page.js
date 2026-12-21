import { studioPage } from '@/lib/studio/guard'
import { canSee } from '@/lib/studio/roles'

export const metadata = { title: 'Plus · Coco Studio' }

// Plus (16 §2.1): everything that is not a daily tab, filtered by role.
export default async function Plus() {
  const { user, payload } = await studioPage('plus')
  // « Écrivez-nous » (Studio › Messages): conversations with unread visitor messages, also the « Plus » tab badge.
  const unread = canSee(user, 'messages') ? ((await payload.count({ collection: 'conversations', where: { unreadForShop: { greater_than: 0 } }, overrideAccess: true }).catch(() => null))?.totalDocs ?? 0) : 0
  // Answers the owner has not checked yet (the proposals of lib/facts-proposals.js).
  const toCheck = canSee(user, 'faits') ? ((await payload.count({ collection: 'site-facts', where: { proposed: { equals: true } }, overrideAccess: true }).catch(() => null))?.totalDocs ?? 0) : 0
  const links = [
    ['messages', '/messages/', 'Messages du site', '« Écrivez-nous » : répondre aux visiteurs'],
    ['boutique', '/boutique/', 'Boutique & heures', 'Fermeture, délai, pause, heures, commande en ligne'],
    ['semaine', '/semaine/', 'Cette semaine', 'La semaine en chiffres et ce qui reste à faire'],
    ['vitrine', '/vitrine/', 'Vitrine', 'Épuisé, photo du jour'],
    ['faits', '/plus/faits/', 'Infos du site à compléter', 'Les réponses du site à vérifier, par sujet'],
    ['journal', '/plus/journal/', 'Journal', 'Billets du site : écrire, traduire, programmer'],
    ['produits', '/plus/produits/', 'Produits', 'Ajouter, formats, prix, photos, allergènes, taxes'],
    ['paiement', '/plus/paiement/', 'Paiement', 'À la cueillette, en ligne : connecter Stripe'],
    ['question', '/plus/question/', 'Noter une question de client', 'Pour la FAQ du site'],
    ['agence', '/agence/', 'Agence', 'Rapports et système'],
    ['reglages', '/plus/reglages/', 'Réglages', 'Appareil, équipe, NIP, clés'],
  ].filter(([screen]) => canSee(user, screen))
  const advanced = ['proprietaire', 'gerant', 'agence'].includes(user.role)
  return (
    <>
      <div className="st-head">
        <h1>Plus</h1>
      </div>
      <ul className="nav-list">
        {links.map(([key, href, label, hint]) => (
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
                <small>{hint}</small>
              </span>
              <span aria-hidden="true">›</span>
            </a>
          </li>
        ))}
        {advanced && (
          <li>
            <a href="/admin">
              <span>
                Avancé
                <small>Pages, FAQ, traductions, médias, modèles de messages, registre des changements</small>
              </span>
              <span aria-hidden="true">›</span>
            </a>
          </li>
        )}
      </ul>
    </>
  )
}
