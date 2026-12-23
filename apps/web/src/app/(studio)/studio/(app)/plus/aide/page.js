import Link from 'next/link'
import { studioPage } from '@/lib/studio/guard'
import { startList, START_HIDDEN_COOKIE } from '@/lib/studio/todo'
import { readCookie } from '@/lib/studio/stepup'
import { silentWords } from '@/lib/studio/format'
import { liveChannels } from '@/lib/messaging/senders'
import { paymentOptions } from '@/lib/payments/settings'
import { quotesByLink } from '@/lib/payments/provider'
import { StartList } from '@/components/studio/StartList'
import { StartToggle } from '@/components/studio/StartToggle'

export const metadata = { title: 'Aide · Coco Studio' }

// Plus › Aide, from docs/22: where to start, how to do what comes back every week, who to ask. A task only shows for someone
// who can do it. The agency's phone number is not here because the repo does not have it (docs/10 §6 still asks for it).
export default async function Aide() {
  const ctx = await studioPage('plus')
  const owner = ctx.user.role === 'proprietaire'
  const shop = owner ? await ctx.payload.findGlobal({ slug: 'shop', locale: 'fr', depth: 0, ...ctx.as }) : null
  const lines = owner ? await startList(ctx, { now: new Date(), shop }) : null
  const hiddenHere = readCookie(ctx.headers, START_HIDDEN_COOKIE) === 'masque'
  const channels = liveChannels()
  const byLink = quotesByLink(await paymentOptions(ctx.payload), channels)
  const tasks = [
    ctx.can('order.ready') && {
      key: 'commande',
      title: 'Une commande arrive',
      steps: ['Elle paraît dans Aujourd’hui et Commandes, avec le code de cueillette du client.', 'Quand elle est prête, touchez « Marquer prête ».', 'Au comptoir, touchez « Remettre la commande » : le client donne son code.', !channels.sms && `Aucun ${silentWords(channels)} ne part encore : Studio vous dit quand appeler le client.`],
      href: '/commandes/',
      link: 'Voir les commandes',
    },
    ctx.can('request.confirm') && {
      key: 'gateau',
      title: 'Une demande de gâteau',
      steps: byLink
        ? ['Elle paraît dans Demandes.', 'Touchez « Donner un prix » : le client reçoit le prix et le lien d’acompte.', 'Vous pouvez aussi refuser ou proposer une autre date.']
        : ['Elle paraît dans Demandes. Appelez le client et convenez du prix.', 'Touchez « Confirmer le prix » : la commande s’ajoute à sa journée.', 'Pour refuser ou proposer une autre date, dites-le au téléphone, puis notez-le dans Studio.'],
      href: '/demandes/',
      link: 'Voir les demandes',
    },
    ctx.can('product.formats') && {
      key: 'prix',
      title: 'Changer un prix',
      steps: ['Dans Produits, ouvrez le produit, puis « Changer les formats et les prix ».', 'Tapez le nouveau prix et touchez « Enregistrer ».', 'Studio demande de confirmer que c’est vous, puis vous ramène à la même page avec ce que vous avez tapé : touchez encore « Enregistrer ».'],
      href: '/plus/produits/',
      link: 'Voir les produits',
    },
    ctx.can('product.soldout') && {
      key: 'epuise',
      title: 'Un produit est épuisé',
      steps: ['Dans Vitrine, touchez « Épuisé » à côté du produit, ou choisissez-le dans « Marquer épuisé ».', 'Le site l’affiche aussitôt, et le produit revient tout seul à la prochaine ouverture.', 'Une erreur? Touchez « Annuler » juste après, ou « Remettre » plus tard.', 'La liste « Disponible aujourd’hui » se vide chaque nuit à 3 h; « Reprendre hier » la remet.'],
      href: '/vitrine/#disponible',
      link: 'Aller à la vitrine',
    },
    ctx.can('shop.hours') && {
      key: 'heures',
      title: 'Fermer un jour ou changer les heures',
      steps: ['Dans Boutique & heures : « Fermeture exceptionnelle » pour une tempête ou un imprévu, « Jours spéciaux » pour les Fêtes, « Heures habituelles » pour la semaine.', 'Avant de fermer, Studio montre ce que ça va faire. Une erreur? Touchez « Annuler » juste après, ou « Rouvrir maintenant » plus tard.', 'Des commandes étaient prévues ces jours-là? Leur liste reste sur la même page, avec le téléphone de chaque client.'],
      href: '/boutique/',
      link: 'Aller à Boutique & heures',
    },
  ].filter(Boolean)

  return (
    <>
      <p>
        <Link href="/plus/">‹ Plus</Link>
      </p>
      <div className="st-head">
        <h1>Aide</h1>
      </div>

      {owner && (
        <>
          <StartList lines={lines} />
          {!lines[0].done && <p className="meta">Commencez par les prix : le prix écrit dans le récapitulatif d’un client est celui qu’il paie.</p>}
          {hiddenHere && lines.some((l) => !l.done) && <StartToggle cookie={START_HIDDEN_COOKIE} label="Remettre cette liste sur Aujourd’hui" />}
        </>
      )}

      {tasks.length > 0 && (
        <section aria-labelledby="comment-faire">
          <h2 id="comment-faire">Comment faire</h2>
          {tasks.map((t) => (
            <details className="card" key={t.key}>
              <summary className="help-task">{t.title}</summary>
              <ol className="help-steps">
                {t.steps.filter(Boolean).map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              <a className="btn" href={t.href}>
                {t.link}
              </a>
            </details>
          ))}
        </section>
      )}

      {ctx.user.role !== 'agence' && (
        <section aria-labelledby="a-qui-demander">
          <h2 id="a-qui-demander">À qui demander</h2>
          <p className="card">
            {owner
              ? 'Un mot de passe oublié, un problème sur le site ou dans Studio : appelez l’agence (Yahya, BrandHub.ma).'
              : ctx.user.role === 'traduction'
                ? 'Une question sur un texte ou un problème dans Studio : voyez avec l’agence (Yahya, BrandHub.ma).'
                : 'Un mot de passe ou un NIP oublié, une question sur un prix ou une commande : demandez à la propriétaire. Pour un problème sur le site ou dans Studio, elle appelle l’agence (Yahya, BrandHub.ma).'}
          </p>
        </section>
      )}
    </>
  )
}
