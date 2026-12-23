// Data only (no schema change): the sentences of a live site that were wrong, or that contradicted another page, found by
// the reviews of 2026-12-23. deploy.sh runs it once, after its database dump; the seed files say the same for a fresh install.
//   1. the site's answers: the pastries and prices of the owner's list, the large quantities (online too: the site applies the
//      same notice itself), the holiday hours (the table of the page gives them, a sentence would contradict it one day);
//   2. the pages: no allergen list has been checked yet, so nothing promises one; the shop's own table is the reference for
//      its hours; the size for 20 people; a sentence on the Yule logs that is true all year;
//   3. the Journal: the chocolatine is on the menu, the parade of December 5 is over, workshops start at age 8;
//   4. the Yule logs' descriptions: « à précommander » is false once the pre-orders are closed.
// The old words are written here, beside the new ones, and compared whatever their spaces: a sentence the shop has rewritten
// is left alone, and so is an answer it has checked (« C'est bon ») or a page it has taken off the site. Running it twice
// changes nothing more. down() changes nothing back: the dump taken before migrating is the way back.
import { frTypo, frenchCopy } from '../lib/typo.js'
import { seedHash } from '../seed/journal-data.js'

const DAY = '2026-12-23'
const slot = (label) => `[[FACT NEEDED: ${label}]]`

// Answer → per language, [the agency's old words, the new ones].
export const ANSWERS = {
  'liste-patisseries': {
    fr: ['mousse au chocolat, Gâteau Royal, verrine kunafa pistache, Paris-Brest et, côté salé, vol-au-vent, feuilletés, mini pizzas, pastillas au poulet et sandwichs', 'millefeuille, éclair, opéra, St-Honoré, napoléon, forêt nouvelle, Paris-Brest, mousse au chocolat, Gâteau Royal, verrine kunafa pistache et, côté salé, vol-au-vent, feuilletés, mini pizzas, pastillas au poulet et sandwichs'],
    en: ['chocolate mousse, Gâteau Royal, pistachio kunafa verrine, Paris-Brest and, on the savoury side, vol-au-vent, puff pastries, mini pizzas, chicken pastillas and sandwiches', 'millefeuille, éclair, opéra, St-Honoré, napoléon, forêt nouvelle, Paris-Brest, chocolate mousse, Gâteau Royal, pistachio kunafa verrine and, on the savoury side, vol-au-vent, puff pastries, mini pizzas, chicken pastillas and sandwiches'],
  },
  'patisseries-saison': {
    fr: ['mousse au chocolat, Gâteau Royal et Paris-Brest', 'millefeuille, éclair, opéra, St-Honoré, Paris-Brest, Gâteau Royal et mousse au chocolat'],
    en: ['chocolate mousse, Gâteau Royal and Paris-Brest', 'millefeuille, éclair, opéra, St-Honoré, Paris-Brest, Gâteau Royal and chocolate mousse'],
  },
  'prix-patisseries': {
    fr: ['de 4,95 $ à 7,25 $ la pâtisserie individuelle, avant taxes', '5,50 $ le Paris-Brest, avant taxes; à titre indicatif, les autres pâtisseries sucrées individuelles vont de 4,95 $ à 7,50 $'],
    en: ['$4.95 to $7.25 for an individual pastry, before taxes', '$5.50 for the Paris-Brest, before taxes; as a guide, the other individual sweet pastries run from $4.95 to $7.50'],
  },
  'boites-groupes': {
    fr: ['Oui : à partir de 12 viennoiseries, avec 48 h d’avance, par téléphone au 450-372-7177.', 'Oui : à partir de 12 viennoiseries, avec 48 h d’avance, en ligne ou par téléphone au 450-372-7177.'],
    en: ['Yes: from 12 viennoiseries, 48 hours ahead, by phone at 450-372-7177.', 'Yes: from 12 viennoiseries, 48 hours ahead, online or by phone at 450-372-7177.'],
  },
  'pain-quantite': {
    fr: ['Oui : à partir de 6 pains, avec 48 h d’avance, par téléphone au 450-372-7177.', 'Oui : à partir de 6 pains, avec 48 h d’avance, en ligne ou par téléphone au 450-372-7177.'],
    en: ['Yes: from 6 loaves, 48 hours ahead, by phone at 450-372-7177.', 'Yes: from 6 loaves, 48 hours ahead, online or by phone at 450-372-7177.'],
  },
  'patisseries-evenement': {
    fr: ['Oui : à partir de 12 pâtisseries, avec 72 h d’avance, par téléphone au 450-372-7177. La boutique prépare aussi des plateaux de bouchées salées.', 'Oui : à partir de 12 pâtisseries, avec 72 h d’avance, en ligne ou par téléphone au 450-372-7177. La boutique prépare aussi des plateaux de bouchées salées.'],
    en: ['Yes: from 12 pastries, 72 hours ahead, by phone at 450-372-7177. The shop also makes platters of savoury bites.', 'Yes: from 12 pastries, 72 hours ahead, online or by phone at 450-372-7177. The shop also makes platters of savoury bites.'],
  },
  'heures-fetes': {
    fr: ['à Noël 2026, ouvert le 25 décembre de 10 h à 14 h; pour les autres jours de congé, appelez au 450-372-7177 avant de vous déplacer', 'les heures des Fêtes sont dans le tableau de cette page; en cas de doute, appelez au 450-372-7177 avant de vous déplacer'],
    en: ['at Christmas 2026, open December 25 from 10 a.m. to 2 p.m.; for other holidays, call 450-372-7177 before you come', 'the holiday hours are in the table on this page; if in doubt, call 450-372-7177 before you come'],
  },
}

// Page → per language, the same pairs. `note`: the page's « Note de mise à jour », which moves with « Mis à jour » when the
// visible words change (the other pages already carry the day's note, 20261223_170000).
export const PAGES = {
  carte: {
    fr: [
      ['avec formats, prix et allergènes affichés en texte.', 'avec formats, portions et prix écrits en texte.'],
      ['Les allergènes vérifiés par une personne de l’équipe sont sur la page du produit et dans le tableau de la page Allergènes. Sans cette vérification, la page vous invite à appeler la boutique au lieu d’afficher une liste incomplète.', 'Demandez-les à la boutique, au 450-372-7177, avant de commander. Quand une personne de l’équipe a vérifié la liste d’un produit, cette liste paraît sur la page du produit et sur la page Allergènes; sans cette vérification, la page vous invite à appeler au lieu d’afficher une liste incomplète.'],
    ],
    en: [
      ['with sizes, prices and allergens shown as text.', 'with sizes, servings and prices shown as text.'],
      ['Allergens checked by a team member are on the product’s page and in the Allergens table. Without that check, the page invites you to call the shop instead of showing an incomplete list.', 'Ask the shop, at 450-372-7177, before you order. Once a team member has checked a product’s list, it appears on the product’s page and on the Allergens page; without that check, the page invites you to call instead of showing an incomplete list.'],
    ],
  },
  'nous-trouver': {
    fr: [
      ['Heures, selon sa fiche Google relevée le 23 décembre 2026 :', 'Heures :'],
      ['Les heures des jours fériés et du temps des Fêtes sont publiées sur cette page avant chaque congé :', 'Ça dépend du jour :'],
    ],
    en: [
      ['Hours, from its Google listing as read on December 23, 2026:', 'Hours:'],
      ['Holiday and statutory-holiday hours are posted on this page before each holiday:', 'It depends on the day:'],
    ],
  },
  allergenes: {
    fr: [
      ['Allergènes des produits de la Pâtisserie Coco Vanille, à Granby, vérifiés par une personne de l’équipe. Une allergie? Appelez la boutique avant de commander.', 'Une allergie? Appelez la boutique, à Granby, au 450-372-7177 avant de commander : ce site n’affiche les allergènes d’un produit qu’une fois sa liste vérifiée.'],
      ['La Pâtisserie Coco Vanille, à Granby, indique les allergènes prioritaires des produits dont la liste a été vérifiée par une personne de l’équipe. Ce site ne présente aucun produit comme « sans gluten », « sans noix » ou « sans arachides ». En cas d’allergie, appelez au 450-372-7177 avant de commander.', 'La Pâtisserie Coco Vanille, à Granby, affiche les allergènes d’un produit seulement quand une personne de l’équipe a vérifié sa liste. Sans liste vérifiée, demandez-les au 450-372-7177 avant de commander. Ce site ne présente aucun produit comme « sans gluten », « sans noix » ou « sans arachides ».'],
      ['La Pâtisserie Coco Vanille indique les allergènes prioritaires reconnus par Santé Canada', 'Une liste vérifiée nomme les allergènes prioritaires reconnus par Santé Canada'],
      ['Chaque liste d’allergènes est vérifiée et datée par une personne de l’équipe, jamais générée automatiquement.', 'Par une personne de l’équipe, qui vérifie et date la liste d’un produit avant sa publication; aucune liste n’est générée automatiquement.'],
    ],
    en: [
      ['Allergens of Pâtisserie Coco Vanille products in Granby, Québec, checked by a member of the team. If you have an allergy, call the shop before you order.', 'An allergy? Call the shop in Granby, Québec, at 450-372-7177 before you order: this website shows a product’s allergens only once its list has been checked.'],
      ['Pâtisserie Coco Vanille in Granby, Québec, shows the priority allergens of the products whose list a team member has checked. This website presents no product as “gluten-free”, “nut-free” or “peanut-free”. If you have an allergy, call 450-372-7177 before you order, to talk about ingredients and preparation.', 'Pâtisserie Coco Vanille in Granby, Québec, shows a product’s allergens only once a team member has checked its list. Without a checked list, call 450-372-7177 before you order, to talk about ingredients and preparation. This website presents no product as “gluten-free”, “nut-free” or “peanut-free”.'],
      ['Pâtisserie Coco Vanille lists the priority allergens recognised by Health Canada', 'A checked list names the priority allergens recognised by Health Canada'],
      ['Each allergen list is checked and dated by a team member, never generated automatically.', 'By a team member, who checks and dates a product’s list before it is published; no list is generated automatically.'],
    ],
    note: {
      fr: ['Risque de contamination croisée et vérification des allergènes précisés. Aucune allégation « sans gluten » sur ce site.', 'Façon d’obtenir les allergènes d’un produit précisée : appeler la boutique tant que sa liste n’est pas vérifiée.'],
      en: ['Cross-contact risk and allergen checks made clear. No “gluten-free” claim on this website.', 'How to get a product’s allergens made clear: call the shop until its list has been checked.'],
    },
  },
  faq: {
    fr: [
      [`Pour 20 personnes, le bon format dépend du nombre de portions par taille : ${slot('portions par format de gâteau')}.`, `Pour 20 personnes, choisissez ${slot('format pour 20 portions')}.`],
      ['Les allergènes vérifiés sont sur la page Allergènes; en cas d’allergie, appelez avant de commander.', 'La page Allergènes indique, produit par produit, si la liste a été vérifiée; en cas d’allergie, appelez avant de commander.'],
    ],
    en: [
      [`For 20 people, the right size depends on the number of servings per size: ${slot('servings per cake size')}.`, `For 20 people, choose ${slot('size for 20 servings')}.`],
      ['Checked allergens are on the Allergens page; if you have an allergy, call before you order.', 'The Allergens page shows, product by product, whether the list has been checked; if you have an allergy, call before you order.'],
    ],
  },
  viennoiseries: {
    fr: [['à récupérer en boutique. Prix et allergènes en texte.', 'à récupérer en boutique. Prix écrits en texte.']],
    en: [['for pickup at the shop. Prices and allergens as text.', 'for pickup at the shop. Prices written as text.']],
  },
  pains: {
    fr: [
      ['Variétés, prix et allergènes écrits en texte.', 'Variétés et prix écrits en texte.'],
      ['Les allergènes vérifiés sont sur la page Allergènes; en cas d’allergie, appelez avant de commander.', 'La page Allergènes indique si la liste d’un pain a été vérifiée; en cas d’allergie, appelez avant de commander.'],
    ],
    en: [
      ['Varieties, prices and allergens written as text.', 'Varieties and prices written as text.'],
      ['Checked allergens are on the Allergens page; if you have an allergy, call before you order.', 'The Allergens page shows whether a bread’s list has been checked; if you have an allergy, call before you order.'],
    ],
    note: {
      fr: ['Pains offerts, heures de sortie du four et commande précisés.', 'Réponse sur le pain sans gluten et les allergènes précisée.'],
      en: ['Breads offered, baking times and ordering made clear.', 'Answer about gluten-free bread and allergens made clear.'],
    },
  },
  patisseries: {
    fr: [['feuilletés et pastillas, avec prix et allergènes en texte.', 'feuilletés et pastillas, avec leur prix en texte.']],
    en: [['puff pastries and pastillas, with prices and allergens as text.', 'puff pastries and pastillas, with prices as text.']],
  },
  accessibilite: {
    fr: [['les heures, les prix, la FAQ et les allergènes sont dans le HTML de chaque page.', 'les heures, les prix et la FAQ sont dans le HTML de chaque page.']],
    en: [
      ['A manual check with a screen reader is made before launch, then every year; its date is published here.', 'A manual check with a screen reader is added once a year.'],
      ['hours, prices, the FAQ and allergens are in the HTML of every page.', 'hours, prices and the FAQ are in the HTML of every page.'],
    ],
    note: {
      fr: ['Commande sans le site précisée : par téléphone ou au comptoir.', 'Contenu offert sans JavaScript précisé.'],
      en: ['Ordering without the website made clear: by phone or at the counter.', 'Manual checks and content without JavaScript made clear.'],
    },
  },
  prix: {
    fr: [],
    en: [['The table shows it once the shop has confirmed both numbers, so you can compare sizes.', 'The table shows it for every size, so you can compare them.']],
  },
  buches: {
    fr: [['Elles se précommandent sur cette page et se récupèrent en boutique.', 'Les précommandes ouvrent chaque année en novembre; cette page donne les dates de la saison, et les bûches se récupèrent en boutique.']],
    en: [['They are pre-ordered on this page and picked up at the shop.', 'Pre-orders open each year in November; this page gives the season’s dates, and the logs are picked up at the shop.']],
  },
}

// Post → the same pairs. `gone`: what spoke of a day that is over, a section, a question or a line of a list, each as its
// strings; it goes only if all of them are still the agency's. `sources`: [old label, the source that replaces it], and
// `more`, the sources added. The posts already say « Mis à jour le 23 décembre 2026 ».
const HOURS_PAGE = { label: 'Pâtisserie Coco Vanille, page « Nous trouver » : heures d’ouverture', url: 'https://cocovanille.ca/nous-trouver/', date: DAY }
const LISTING = 'Fiche Google de la Pâtisserie Coco Vanille : heures d’ouverture relevées et transmises par l’Agence'
export const POSTS = {
  'chocolatine-ou-pain-au-chocolat': {
    fr: [
      ['La boutique annonce des « viennoiseries & croissants », sans nommer les chocolatines : téléphonez avant de vous déplacer.', 'Oui : la chocolatine est à la carte de la Pâtisserie Coco Vanille; sa page, dans Viennoiseries, donne son prix et son délai de commande.'],
      ['Heures selon la fiche Google de la boutique, relevées le 23 décembre 2026 :', 'Heures de la boutique :'],
      ['La Pâtisserie Coco Vanille, au 3, rue Court, annonce des viennoiseries et des croissants dans sa publication épinglée du 25 août 2026. Téléphone : 450-372-7177.', 'À la Pâtisserie Coco Vanille, au 3, rue Court : croissants, chocolatines et croissants aux amandes sont à la carte. Téléphone : 450-372-7177.'],
    ],
    en: [
      ['The shop lists “viennoiseries & croissants” without naming chocolatines, so call before you go.', 'Yes: the chocolatine is on the menu at Pâtisserie Coco Vanille; its page, under Viennoiseries, shows its price and how far ahead to order.'],
      ['Hours from the shop’s Google listing as of December 23, 2026:', 'Shop hours:'],
      ['Pâtisserie Coco Vanille, at 3 rue Court, lists viennoiseries and croissants in its pinned post of August 25, 2026. Phone: 450-372-7177.', 'At Pâtisserie Coco Vanille, 3 rue Court: croissants, chocolatines and almond croissants are on the menu. Phone: 450-372-7177.'],
    ],
    sources: [[LISTING, HOURS_PAGE]],
    more: [{ label: 'Pâtisserie Coco Vanille, page « Chocolatine » de la carte', url: 'https://cocovanille.ca/viennoiseries/chocolatine/', date: DAY }],
  },
  'conserver-croissants-viennoiseries': {
    fr: [['Heures de la boutique du 3, rue Court, selon sa fiche Google relevée le 23 décembre 2026 :', 'Heures de la boutique du 3, rue Court :']],
    en: [['Hours of the shop at 3 rue Court, from its Google listing as of December 23, 2026:', 'Hours of the shop at 3 rue Court:']],
    sources: [[LISTING, HOURS_PAGE]],
  },
  'histoire-paris-brest': {
    fr: [
      ['Des clients de la Pâtisserie Coco Vanille, au 3, rue Court, nomment son Paris-Brest dans leurs avis; appelez pour savoir s’il est en vitrine aujourd’hui.', 'À la Pâtisserie Coco Vanille, au 3, rue Court : le Paris-Brest est à la carte, et des clients le nomment dans leurs avis. Appelez pour savoir s’il est en vitrine aujourd’hui.'],
      ['Heures selon la fiche Google, relevées le 23 décembre 2026 :', 'Heures de la boutique :'],
    ],
    en: [
      ['Customers of Pâtisserie Coco Vanille, at 3 rue Court, mention its Paris-Brest in their reviews; call to check whether it is in the display case today.', 'At Pâtisserie Coco Vanille, 3 rue Court: the Paris-Brest is on the menu, and customers mention it in their reviews. Call to check whether it is in the display case today.'],
      ['Hours from the Google listing as of December 23, 2026:', 'Shop hours:'],
    ],
    sources: [[LISTING, HOURS_PAGE]],
  },
  'demi-journee-centre-ville-granby': {
    fr: [
      ['Le Palace, la place du Marché, le Défilé de Noël du 5 décembre 2026: ce qu’on trouve à pied autour du 3, rue Court, à Granby, et où se stationner gratuitement.', 'Le Palace, la place du Marché, une pause café: ce qu’on trouve à pied autour du 3, rue Court, au centre-ville de Granby, et où se stationner gratuitement.'],
      ['Le samedi 5 décembre 2026, le Défilé de Noël part à 16 h sur la rue Principale, selon son organisateur.', 'Le stationnement municipal du centre-ville est gratuit: il n’y a plus de parcomètres depuis le 12 juin 2021, selon le règlement de la Ville.'],
      ['Stationnement Johnson, 18, rue Johnson: environ 150 m', 'Stationnement Johnson, 18, rue Johnson: environ 120 m'],
      ['Quels événements animent le centre-ville le reste de l’année?', 'Quels événements animent le centre-ville pendant l’année?'],
      ['Au 29 octobre 2026, aucun de ces organisateurs n’avait publié de dates pour 2027.', 'Au 29 octobre 2026, aucun de ces organisateurs n’avait publié de dates pour 2027. Le Défilé de Noël 2026 était annoncé pour le samedi 5 décembre, sur la rue Principale.'],
      ['et le dimanche de 9 h 30 à 16 h (fiche Google, 23 décembre 2026).', 'et le dimanche de 9 h 30 à 16 h.'],
    ],
    en: [
      ['The Palace, the market square and the Christmas parade of December 5, 2026: what is within walking distance of 3 rue Court in Granby, and where to park free.', 'The Palace, the market square and a coffee break: what is within walking distance of 3 rue Court in downtown Granby, Québec, and where to park for free.'],
      ['On Saturday, December 5, 2026, the Christmas parade starts on rue Principale at 4 p.m., according to its organizer.', 'Municipal parking downtown is free: there have been no parking meters since June 12, 2021, under the City’s by-law.'],
      ['Johnson lot, 18 rue Johnson: about 150 m', 'Johnson lot, 18 rue Johnson: about 120 m'],
      ['As of October 29, 2026, none of these organizers had published dates for 2027.', 'As of October 29, 2026, none of these organizers had published dates for 2027. The 2026 Christmas parade was announced for Saturday, December 5, on rue Principale.'],
      ['and Sunday from 9:30 a.m. to 4 p.m. (Google listing, December 23, 2026).', 'and Sunday from 9:30 a.m. to 4 p.m.'],
    ],
    gone: {
      fr: [
        ['Que faire au centre-ville le samedi 5 décembre 2026?', 'Le samedi 5 décembre 2026, le Défilé de Noël de Granby part à 16 h sur la rue Principale, au centre-ville, selon Vie culturelle et communautaire de Granby et le calendrier de la Ville.', 'Au 1er novembre 2026, l’organisme n’avait encore publié ni le parcours ni la programmation détaillée: vérifiez sur vccgranby.org/defiledenoel avant de partir.\n\nLe samedi, la Pâtisserie Coco Vanille est ouverte de 8 h 30 à 17 h 30 (fiche Google, 23 décembre 2026), donc encore une heure et demie après le départ du défilé. Les fermetures exceptionnelles sont signalées sur la page Nous trouver.'],
        ['16 h, le 5 décembre 2026: départ du Défilé de Noël sur la rue Principale'],
        ['Le Défilé de Noël passe-t-il sur la rue Court?', 'On ne le sait pas encore: au 1er novembre 2026, l’organisme annonçait seulement un départ à 16 h sur la rue Principale et promettait la programmation détaillée « prochainement ». La boutique est à environ 35 m de la rue Principale.'],
      ],
      en: [
        ['What is happening downtown on Saturday, December 5, 2026?', 'On Saturday, December 5, 2026, the Granby Christmas parade (Défilé de Noël) starts at 4 p.m. on rue Principale, downtown, according to Vie culturelle et communautaire de Granby and the City’s calendar.', 'As of November 1, 2026, the organizer had not yet published the route or the detailed program, so check vccgranby.org/defiledenoel before you head out.\n\nOn Saturdays, Pâtisserie Coco Vanille is open from 8:30 a.m. to 5:30 p.m. (Google listing, December 23, 2026), so it stays open an hour and a half after the parade starts. Exceptional closures are posted on the Visit page.'],
        ['4 p.m., December 5, 2026: the Christmas parade starts on rue Principale'],
        ['Does the Christmas parade go down rue Court?', 'Nobody knows yet: as of November 1, 2026, the organizer only announced a 4 p.m. start on rue Principale and said the detailed program would come “soon”. The shop is about 35 m from rue Principale.'],
      ],
    },
    sources: [['Heures de la boutique (mercredi au samedi 8 h 30 à 17 h 30, dimanche 9 h 30 à 16 h) : fiche Google « Pâtisserie Cocovanille »', HOURS_PAGE]],
  },
  'ateliers-creatifs-coco-vanille': {
    fr: [
      ['L’âge minimum des participants', 'L’âge minimum des participants: à partir de 8 ans, à confirmer en réservant'],
      ['La boutique n’a pas encore publié d’âge minimum: posez la question en réservant, au 438-528-7818. Son activité d’Halloween 2026 était présentée comme', 'Oui, à partir de 8 ans, à confirmer en réservant au 438-528-7818. L’activité d’Halloween 2026 de la boutique était présentée comme'],
      ['et le dimanche de 9 h 30 à 16 h (fiche Google, 23 décembre 2026).', 'et le dimanche de 9 h 30 à 16 h.'],
    ],
    en: [
      ['The minimum age for participants', 'The minimum age for participants: from age 8, confirmed when you book'],
      ['The shop has not published a minimum age yet, so ask when you book at 438-528-7818. Its 2026 Halloween activity was presented as', 'Yes, from age 8; please confirm when you book at 438-528-7818. The shop’s 2026 Halloween activity was presented as'],
      ['and Sunday from 9:30 a.m. to 4 p.m. (Google listing, December 23, 2026).', 'and Sunday from 9:30 a.m. to 4 p.m.'],
    ],
    sources: [
      ['Pâtisserie Coco Vanille, bio Facebook : « Ateliers créatifs sur réservation » et (438) 528-7818, relayée par l’exploitant', { label: 'Pâtisserie Coco Vanille, bio Facebook : « Ateliers créatifs sur réservation » et (438) 528-7818', url: 'https://www.facebook.com/PatisserieCocoVanille/', date: '2026-10-27' }],
      ['Heures de la boutique (vendredi et samedi 8 h 30 à 17 h 30, dimanche 9 h 30 à 16 h) : fiche Google « Pâtisserie Cocovanille »', HOURS_PAGE],
    ],
  },
}

// The five Yule logs (their French addresses), and the end of their descriptions: what the photo shows comes first and stays.
export const LOGS = ['buche-au-sapin', 'buche-aux-spirales', 'buche-blanche-striee', 'buche-forestiere', 'buche-aux-rosaces']
export const LOG_ENDING = {
  fr: [['Une bûche à précommander à la Pâtisserie Coco Vanille, à Granby, à récupérer au 3, rue Court.', 'Une bûche de Noël de la Pâtisserie Coco Vanille, à Granby, à récupérer au 3, rue Court.']],
  en: [['A Yule log to pre-order from Pâtisserie Coco Vanille in Granby, to pick up at 3 rue Court.', 'A Yule log from Pâtisserie Coco Vanille in Granby, to pick up at 3 rue Court.']],
}

const LOCALES = ['fr', 'en']
const COPY = ['title', 'description', 'h1', 'answer', 'sections', 'faq']
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
// The same words, whatever spaces were saved (a no-break space before « : », « $ » or « h »).
const plain = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const has = (text, words) => plain(text).includes(plain(words))
// Every string of a section, a question or a whole page, without the row ids.
const strings = (value) => {
  if (typeof value === 'string') return [plain(value)]
  if (!value || typeof value !== 'object') return []
  return Object.entries(value).flatMap(([key, v]) => (key === 'id' ? [] : strings(v)))
}

// What to do with one text in one language: the pairs as patterns, typeset like the text they are looked for in.
const rulesOf = ({ pairs = [], gone = [] }, typeset) => ({
  pairs: pairs.map(([from, to]) => ({ from: new RegExp(typeset(from).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'g'), to: typeset(to), grows: has(to, from) })),
  gone: gone.map((block) => block.map((s) => plain(typeset(s)))),
})
const isGone = (value, gone) => gone.some((block) => same(strings(value).sort(), [...block].sort()))
// `grows`: the new words begin with the old ones (« L’âge minimum des participants: à partir de 8 ans »), so once they are
// there they are not written a second time.
const correct = (value, rules) => {
  if (typeof value === 'string') return rules.pairs.reduce((text, { from, to, grows }) => (grows && has(text, to) ? text : text.replace(from, () => to)), value)
  if (Array.isArray(value)) return value.filter((v) => !isGone(v, rules.gone)).map((v) => correct(v, rules))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, correct(v, rules)]))
  return value
}
// The fields that change, and how many sentences are neither the old one nor the new one: the shop's own words.
const changesOf = (doc, rules, fields = COPY) => {
  const data = {}
  for (const field of fields) {
    if (doc[field] === undefined) continue
    const next = correct(doc[field], rules)
    if (!same(next, doc[field])) data[field] = next
  }
  const text = strings(fields.map((field) => data[field] ?? doc[field])).join('\n')
  const kept = rules.pairs.filter(({ to }) => !text.includes(plain(to))).length + rules.gone.filter(([first]) => text.includes(first)).length
  return { data, kept }
}

export async function up({ payload, req }) {
  const SYS = { overrideAccess: true, depth: 0, req }
  const read = (collection, id, locale, opts = {}) => payload.findByID({ collection, id, locale, fallbackLocale: false, ...SYS, ...opts })
  const all = async (collection, keys) => (await payload.find({ collection, where: { key: { in: keys } }, limit: 200, pagination: false, ...SYS })).docs
  const changed = []
  const left = []
  // New words of a published page or product, { fr: data, en: data }. payload.update starts from the newest version: with a
  // draft waiting in Studio, it would publish that draft. The published row is then written by itself, every language at
  // once, as Payload does when it publishes.
  const publish = async (collection, id, byLocale, shared = {}) => {
    const locales = Object.keys(byLocale)
    if ((await read(collection, id, 'fr', { draft: true }))._status !== 'draft') {
      for (const locale of locales) await payload.update({ collection, id, locale, data: { ...byLocale[locale], ...shared, _status: 'published' }, ...SYS })
      return ''
    }
    const row = await payload.db.findOne({ collection, where: { id: { equals: id } }, req })
    for (const locale of locales) for (const [field, value] of Object.entries(byLocale[locale])) row[field] = { ...row[field], [locale]: value }
    await payload.db.updateOne({ collection, id, data: { ...row, ...shared }, req })
    return ' (its draft in Studio left as it is)'
  }

  // 1. Answers: only one still « À vérifier » in Studio, and still the agency's sentence.
  for (const row of await all('site-facts', Object.keys(ANSWERS))) {
    const data = {}
    for (const locale of LOCALES) {
      const [from, to] = ANSWERS[row.key][locale]
      if (plain(row[locale]) === plain(to)) continue
      if (row.proposed && !row.verifiedAt && plain(row[locale]) === plain(from)) data[locale] = to
      else left.push(`answer ${row.key} ${locale}`)
    }
    if (!Object.keys(data).length) continue
    await payload.update({ collection: 'site-facts', id: row.id, data, ...SYS })
    changed.push(`answer ${row.key}`)
  }

  // 2. Pages.
  for (const { id, key, _status, contentUpdatedAt } of await all('pages', Object.keys(PAGES))) {
    // An update with _status « published » would put back online a page the shop has taken off.
    if (_status !== 'published') {
      left.push(`page ${key} (not published)`)
      continue
    }
    const { note, ...pairs } = PAGES[key]
    const byLocale = {}
    for (const locale of LOCALES) {
      const doc = await read('pages', id, locale)
      if (!doc.title) continue
      const typeset = locale === 'fr' ? frTypo : (s) => s
      const { data, kept } = changesOf(doc, rulesOf({ pairs: pairs[locale] }, typeset))
      if (kept) left.push(`page ${key} ${locale} (${kept})`)
      if (!Object.keys(data).length) continue
      if (note && plain(doc.changeNote) === plain(note[locale][0])) data.changeNote = typeset(note[locale][1])
      byLocale[locale] = data
    }
    const locales = Object.keys(byLocale)
    if (!locales.length) continue
    const noon = `${DAY}T16:00:00.000Z`
    const shared = locales.some((locale) => byLocale[locale].changeNote) && new Date(contentUpdatedAt || 0) < new Date(noon) ? { contentUpdatedAt: noon } : {}
    changed.push(`page ${key}${await publish('pages', id, byLocale, shared)}`)
  }

  // 3. Journal. A post still as the seed wrote it keeps that mark (seedHash follows the new text), one edited in Studio stays
  // « edited »: only the agency's sentences change.
  const hashOf = ({ fr, en }) => seedHash({ ...fr, fr, en })
  for (const { id, key } of await all('posts', Object.keys(POSTS))) {
    const { gone = {}, sources: swaps, more = [], ...pairs } = POSTS[key]
    const before = { fr: await read('posts', id, 'fr'), en: await read('posts', id, 'en') }
    const untouched = Boolean(before.fr.seedHash) && before.fr.seedHash === hashOf(before)
    const listed = before.fr.sources || []
    const sources = listed.map((s) => {
      const found = swaps.find(([label]) => plain(label) === plain(s.label))
      return found ? { ...s, ...found[1] } : s
    })
    if (!same(sources, listed)) sources.push(...more)
    let done = false
    for (const locale of LOCALES) {
      if (!before[locale].title) continue
      const { data, kept } = changesOf(before[locale], rulesOf({ pairs: pairs[locale], gone: gone[locale] }, locale === 'fr' ? frenchCopy : (s) => s))
      if (kept) left.push(`post ${key} ${locale} (${kept})`)
      if (locale === 'fr' && !same(sources, listed)) data.sources = sources
      if (!Object.keys(data).length) continue
      await payload.update({ collection: 'posts', id, locale, data, ...SYS })
      done = true
    }
    if (!done) continue
    if (untouched) await payload.update({ collection: 'posts', id, locale: 'fr', data: { seedHash: hashOf({ fr: await read('posts', id, 'fr'), en: await read('posts', id, 'en') }) }, ...SYS })
    changed.push(`post ${key}`)
  }

  // 4. Yule logs. One that is not on the site (taken off, or a draft never published) is not put there.
  const logs = await payload.find({ collection: 'products', where: { slug: { in: LOGS } }, locale: 'fr', limit: LOGS.length, pagination: false, ...SYS })
  for (const { id, slug, _status } of logs.docs) {
    if (_status !== 'published') {
      left.push(`product ${slug} (not published)`)
      continue
    }
    const byLocale = {}
    for (const locale of LOCALES) {
      const doc = await read('products', id, locale)
      if (!doc.summary) continue
      const { data, kept } = changesOf(doc, rulesOf({ pairs: LOG_ENDING[locale] }, locale === 'fr' ? frTypo : (s) => s), ['summary'])
      if (kept) left.push(`product ${slug} ${locale}`)
      if (Object.keys(data).length) byLocale[locale] = data
    }
    if (Object.keys(byLocale).length) changed.push(`product ${slug}${await publish('products', id, byLocale)}`)
  }

  // One line: what changed, and what the shop had already made its own (with the number of sentences).
  if (changed.length || left.length) payload.logger.info(`words that match the shop: changed ${changed.join(', ') || 'nothing'}; left alone ${left.join(', ') || 'nothing'}`)
}

export async function down() {}
