// Data only (no schema change): what the second look at the live site found on 2026-12-23. deploy.sh runs it once, after its
// database dump; the seed files say the same for a fresh install. The rules (what the shop has made its own stays, a second
// run changes nothing) are those of seed/correct-words.js. down() changes nothing back: the dump is the way back.
//   1. answers: the harchas and msemmens can be ordered any open day, 24 h ahead; the size for 20 people is one that gives
//      at least 20 servings, as the page and the calculator say;
//   2. pages: a product is ordered online for a chosen day; the display case is shown only on the days the team fills it; no
//      « STOP » by text message while the shop sends none;
//   3. Journal: no word about how the agency worked; the vol-au-vent can be ordered;
//   4. the heart cake: its photo and its description show a rectangular cake, its one size was called « Cœur de 8 po ».
import { correctWords } from '../seed/correct-words.js'

export const ANSWERS = {
  marocain: {
    fr: ['selon la fournée, surtout la fin de semaine, à environ 2,50 $ l’unité', 'sur commande 24 h d’avance, en ligne ou par téléphone; au comptoir, selon la fournée, surtout la fin de semaine; environ 2,50 $ l’unité'],
    en: ['depending on the batch, mostly on weekends, at about $2.50 each', 'to order 24 hours ahead, online or by phone; at the counter, depending on the batch, mostly on weekends; about $2.50 each'],
  },
  'format-20': {
    fr: ['le gâteau décoré de 10 po, qui donne de 16 à 20 portions, ou la demi-plaque, de 20 à 25 portions', 'la demi-plaque, qui donne de 20 à 25 portions'],
    en: ['the 10-inch decorated cake, which gives 16 to 20 servings, or the half sheet, 20 to 25 servings', 'the half sheet, which gives 20 to 25 servings'],
  },
  'format-prix-20': {
    fr: ['le gâteau décoré de 10 po, à titre indicatif 125 $ avant taxes; la demi-plaque, de 20 à 25 portions, est à 110 $', 'la demi-plaque, de 20 à 25 portions, à titre indicatif 110 $ avant taxes'],
    en: ['the 10-inch decorated cake, as a guide $125 before taxes; the half sheet, 20 to 25 servings, is $110', 'the half sheet, 20 to 25 servings, as a guide $110 before taxes'],
  },
}

export const PAGES = {
  carte: {
    fr: [
      ['Oui : appelez la boutique au 450-372-7177 pour convenir de la date et de l’heure de cueillette; une demande de gâteau personnalisé, sur la page Commander, indique aussi sa date.', 'Oui : en ligne, vous choisissez la journée et l’heure de cueillette; par téléphone, au 450-372-7177, vous en convenez avec la boutique. Une demande de gâteau personnalisé, sur la page Commander, indique aussi sa date.'],
      ['La vitrine du jour, sur la page d’accueil, liste les produits que l’équipe inscrit pour la journée.', 'Le plus sûr est d’appeler au 450-372-7177. Quand l’équipe a rempli la vitrine du jour, la page d’accueil en liste les produits.'],
    ],
    en: [
      ['Yes: call the shop at 450-372-7177 to agree on the pickup date and time; a custom-cake request, on the Order page, also gives its date.', 'Yes: online, you choose the pickup day and time; by phone, at 450-372-7177, you agree on them with the shop. A custom-cake request, on the Order page, also gives its date.'],
      ['Today’s display case, on the home page, lists the products the team enters for the day.', 'The surest way is to call 450-372-7177. Once the team has filled in today’s display case, the home page lists its products.'],
    ],
  },
  viennoiseries: {
    fr: [['La vitrine du jour, sur la page d’accueil, montre ce qui est en vente aujourd’hui.', 'Quand l’équipe a rempli la vitrine du jour, la page d’accueil montre ce qui est en vente.']],
    en: [['Today’s display case, on the home page, shows what is for sale today.', 'Once the team has filled in today’s display case, the home page shows what is for sale.']],
  },
  'gateau-pour-demain': {
    fr: [['Pour aujourd’hui, la vitrine du jour, sur la page d’accueil, montre les gâteaux et les pâtisseries en vente. Appelez au 450-372-7177 pour vérifier avant de vous déplacer.', 'Pour aujourd’hui, appelez au 450-372-7177 avant de vous déplacer : la boutique vous dit quels gâteaux et quelles pâtisseries sont en vitrine.']],
    en: [['For today, the display case on the home page shows the cakes and pastries for sale. Call 450-372-7177 to check before you head over.', 'For today, call 450-372-7177 before you head over: the shop tells you which cakes and pastries are in the display case.']],
  },
  confidentialite: {
    fr: [['Pour les messages, utilisez le lien de désabonnement ou répondez STOP à un texto.', 'Pour les messages, appelez la boutique au 450-372-7177.']],
    en: [['For messages, use the unsubscribe link or reply STOP to a text message.', 'For messages, call the shop at 450-372-7177.']],
  },
}

export const POSTS = {
  'histoire-paris-brest': {
    fr: [],
    en: [],
    sources: [['RestoMontreal, Pâtisserie Cocovanille, Granby : résumés des avis de clients (lus par résumés de recherche)', { label: 'RestoMontreal, Pâtisserie Cocovanille, Granby : résumés des avis de clients' }]],
  },
  'demi-journee-centre-ville-granby': {
    fr: [['L’Agence a calculé ces distances le 29 octobre 2026, à partir du point de la boutique, sur les données d’OpenStreetMap', 'Ces distances ont été calculées le 29 octobre 2026, à partir du point de la boutique, sur les données d’OpenStreetMap']],
    en: [['The agency computed these distances from the shop’s map point on OpenStreetMap data on October 29, 2026.', 'These distances were computed from the shop’s map point on OpenStreetMap data on October 29, 2026.']],
    sources: [['OpenStreetMap (données ODbL) : distances calculées par l’Agence depuis le point de la boutique (45,3995807, -72,7250821)', { label: 'OpenStreetMap (données ODbL) : distances calculées depuis le point de la boutique (45,3995807, -72,7250821)' }]],
  },
  'vol-au-vent-histoire': {
    fr: [['Le vol-au-vent figure dans la section Pâtisseries du site. Pour savoir s’il est offert pour les Fêtes, avec quelle garniture et dans quel délai, appelez la boutique au 450-372-7177.', 'Oui : le vol-au-vent est à la carte. Sa page, dans Pâtisseries, donne son prix et son délai de commande. Pour une grande quantité ou une question sur la garniture, appelez la boutique au 450-372-7177.']],
    en: [['The vol-au-vent is listed in the Pastries section of the website. To find out whether it is available for the holidays, with which filling and how far ahead to order, call the shop at 450-372-7177.', 'Yes: the vol-au-vent is on the menu. Its page, under Pastries, shows its price and how far ahead to order. For a large quantity or a question about the filling, call the shop at 450-372-7177.']],
  },
}

export const HEART = 'gateau-coeur-a-la-creme'
export const HEART_SIZE = { fr: ['Cœur de 8 po', 'Format unique'], en: ['8-inch heart', 'One size'] }
const plain = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()

export async function up(args) {
  await correctWords(args, { name: 'words after the second look', day: '2026-12-25', answers: ANSWERS, pages: PAGES, posts: POSTS })
  const { payload, req } = args
  const SYS = { overrideAccess: true, depth: 0, req }
  const found = await payload.find({ collection: 'products', where: { slug: { in: [HEART] } }, locale: 'fr', limit: 1, pagination: false, ...SYS })
  for (const { id, _status } of found.docs) {
    // With a draft waiting in Studio, an update would publish it: the shop sees the size's name there and decides.
    const newest = await payload.findByID({ collection: 'products', id, locale: 'fr', draft: true, ...SYS })
    if (_status !== 'published' || newest._status === 'draft') continue
    for (const locale of ['fr', 'en']) {
      const { variants = [] } = await payload.findByID({ collection: 'products', id, locale, fallbackLocale: false, ...SYS })
      const [from, to] = HEART_SIZE[locale]
      if (!variants.some((v) => plain(v.label) === from)) continue
      const next = variants.map((v) => (plain(v.label) === from ? { ...v, label: to, sizeInches: null } : v))
      await payload.update({ collection: 'products', id, locale, data: { variants: next, _status: 'published' }, ...SYS })
      payload.logger.info(`words after the second look: heart cake, size renamed (${locale})`)
    }
  }
}

export async function down() {}
