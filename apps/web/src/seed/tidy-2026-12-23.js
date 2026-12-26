// What the price list of 2026-12-07 and the hours of 2026-12-23 left behind, found by reading every page of the site
// after them: answers that still gave the classic cakes in inches (they now go by number of people) or 95 $ for 20
// people, the Yule-log pre-orders spoken of as open (they closed on December 18), the holiday hours, the day the Google
// listing was read, and the Journal's posts that quote the shop's hours. Also two sentences of November 2 and 5 that only
// ever changed in the seed: a site already live kept the old ones. The new words live where a fresh install reads them
// (lib/facts-proposals.js, content.js, catalogue-data.js, journal-posts.json); this module holds the old ones, so the data
// migration changes a text only while it is still the seed's own. Pure module: the unit tests read it.
import { frTypo } from '../lib/typo.js'
import { fixSundayHours } from './hours-2026-12-23.js'

const PHONE = '450-372-7177'

// Old answer → replaced by PROPOSALS[key]. An answer the owner has rewritten in Studio is not in this list any more.
export const OLD_ANSWERS = {
  'produits-saisonniers': { fr: 'les bûches de Noël, en précommande jusqu’au 18 décembre', en: 'Yule logs, open for pre-order until December 18' },
  'plus-grand': { fr: 'le 10 po, pour 16 à 20 portions; un gâteau à deux étages sert de 25 à 40 personnes', en: 'the 10-inch, for 16 to 20 servings; a two-tier cake serves 25 to 40 people' },
  'format-20': { fr: 'le 10 po, qui donne de 16 à 20 portions', en: 'the 10-inch, which gives 16 to 20 servings' },
  'format-prix-20': { fr: 'le 10 po, à environ 95 $ avant taxes', en: 'the 10-inch, at about $95 before taxes' },
  'lendemain-gateaux': { fr: 'Les gâteaux classiques de la carte, en 6 po ou en 8 po, selon les places libres de la journée.', en: 'The classic cakes on the menu, in 6-inch or 8-inch, depending on the spots left that day.' },
  'lendemain-formats': { fr: 'le 6 po et le 8 po', en: '6-inch and 8-inch' },
  'heures-fetes': { fr: `du 24 décembre au 2 janvier, appelez au ${PHONE} avant de vous déplacer`, en: `from December 24 to January 2, call ${PHONE} before you come` },
  'buches-oui-non': { fr: 'oui, en précommande', en: 'yes, by pre-order' },
  'buches-precommandes': { fr: 'ouvertes jusqu’au 18 décembre 2026', en: 'open until December 18, 2026' },
}

// The same words, whatever spaces were saved (a no-break space before « $ » or « h »).
const plain = (s) => String(s ?? '').replace(/[\s\u00a0\u202f]+/g, ' ').trim()
export const isOldAnswer = (key, locale, text) => Boolean(OLD_ANSWERS[key]) && plain(text) === plain(OLD_ANSWERS[key][locale])

// Pages and posts say the day the hours were read on the Google listing: read again on 2026-12-23.
export const READ_AGAIN = '2026-12-23'
const S = '[\\s\\u00a0\\u202f]'
const FR_READ = new RegExp(`(fiche${S}Google[^.;]{0,40}?)27(${S})octobre(${S})2026`, 'g')
const EN_READ = new RegExp(`(Google${S}listing[^.;]{0,40}?)October(${S})27,(${S})2026`, 'g')
export const fixReadDay = (text) =>
  typeof text === 'string' ? text.replace(FR_READ, (m, before, s1, s2) => `${before}23${s1}décembre${s2}2026`).replace(EN_READ, (m, before, s1, s2) => `${before}December${s1}23,${s2}2026`) : text

// Old sentence → new one, in each language: « À propos », once no picture carried a notice any more (owner's decision,
// 2026-11-04), and the raspberry cake, described as its photo shows it.
export const SENTENCES = {
  fr: [
    ['toute photo qui n’est pas celle de la boutique porte la mention « Photo d’illustration ».', 'une photo qui n’est pas celle de la boutique sert d’illustration : elle ne montre pas un de ses produits.'],
    ['Un gâteau rond couvert de crème et de copeaux blancs, couronné de framboises.', 'Un gâteau rond couvert de rosaces de crème et de copeaux blancs, couronné de framboises, avec un message « Bonne fête ».'],
  ],
  en: [
    ['any photo that is not the shop’s own is labelled “Illustrative photo”.', 'a photo that is not the shop’s own is an illustration: it does not show one of its products.'],
    ['A round cake covered in cream and white shavings, crowned with raspberries.', 'A round cake covered in cream rosettes and white shavings, crowned with raspberries, with a "Bonne fête" message.'],
  ],
}
const loose = (sentence) => new RegExp(sentence.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, S), 'g')
const PAIRS = Object.fromEntries(Object.entries(SENTENCES).map(([locale, list]) => [locale, list.map(([from, to]) => [loose(from), locale === 'fr' ? frTypo(to) : to])]))
export const fixSentences = (text, locale) => (typeof text === 'string' ? (PAIRS[locale] || []).reduce((out, [from, to]) => out.replace(from, () => to), text) : text)

// A string, or every string of a document (sections, FAQ): ids and other values stay as they are.
const deep = (value, fix) => {
  if (typeof value === 'string') return fix(value)
  if (Array.isArray(value)) return value.map((v) => deep(v, fix))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, deep(v, fix)]))
  return value
}
export const fixPageDeep = (value, locale) => deep(value, (text) => fixSentences(fixReadDay(fixSundayHours(text)), locale))

// The pages whose words changed that day (their own, or an answer they show), with the line that says what: « Mis à jour
// le 23 décembre 2026 » and « Note de mise à jour ». content.js writes the same.
const HOURS_NOTE = { fr: 'Heures de la boutique mises à jour : le dimanche jusqu’à 16 h, et l’horaire de Noël.', en: 'Shop hours updated: Sunday until 4 p.m., and the Christmas hours.' }
export const PAGE_NOTES = {
  home: HOURS_NOTE,
  carte: { fr: 'Pâtisseries ajoutées et produits de saison mis à jour.', en: 'Pastries added and seasonal products updated.' },
  commander: HOURS_NOTE,
  'nous-trouver': HOURS_NOTE,
  'zoo-de-granby': { fr: 'Heures de la boutique mises à jour. Trajet calculé le 29 octobre 2026; règles du Zoo et plans de stationnement de la Ville lus le même jour.', en: 'Shop hours updated. Route calculated on October 29, 2026; the Zoo’s rules and the City’s parking maps read the same day.' },
  'a-propos': { fr: 'Équipe, lieu de fabrication et façons de joindre la boutique précisés; note sur les photos d’illustration.', en: 'Team, where products are made and ways to reach the shop made clear; note on illustrative photos.' },
  faq: { fr: 'Heures de la boutique, formats et prix des gâteaux classiques mis à jour.', en: 'Shop hours, and the sizes and prices of the classic cakes, updated.' },
  gateaux: { fr: 'Formats et prix des gâteaux classiques, selon la liste de prix de la boutique.', en: 'Sizes and prices of the classic cakes, from the shop’s own price list.' },
  patisseries: { fr: 'Pâtisseries et prix ajoutés, selon la liste de prix de la boutique.', en: 'Pastries and prices added, from the shop’s own price list.' },
  prix: { fr: 'Prix des gâteaux classiques et des pâtisseries, selon la liste de prix de la boutique.', en: 'Prices of the classic cakes and pastries, from the shop’s own price list.' },
  calculateur: { fr: 'Formats mis à jour : gâteaux classiques pour 6, 8, 10 ou 12 personnes.', en: 'Sizes updated: classic cakes for 6, 8, 10 or 12 people.' },
  'gateau-pour-demain': { fr: 'Formats offerts pour le lendemain mis à jour : pour 6, 8, 10 ou 12 personnes.', en: 'Sizes offered for the next day updated: for 6, 8, 10 or 12 people.' },
  buches: { fr: 'Précommandes de Noël 2026 terminées depuis le 18 décembre.', en: 'Christmas 2026 pre-orders closed since December 18.' },
}

// The Journal: only the hours and the day beside them. The post then says « Mis à jour le 23 décembre 2026 » and, at its
// foot, what was updated.
export const POST_NOTE = {
  fr: 'Heures de la boutique mises à jour le 23 décembre 2026 (le dimanche, jusqu’à 16 h).',
  en: 'Shop hours updated on December 23, 2026 (Sunday until 4 p.m.).',
}
export const fixPostText = (text) => fixReadDay(fixSundayHours(text))
export const fixPostDeep = (value) => deep(value, fixPostText)
// A source line: the listing as read again that day, and no « relayée par l'exploitant ».
export function fixPostSource(source) {
  const label = fixSundayHours(source?.label)
  if (label !== source?.label) return { ...source, label: label.replace(', relayée par l’exploitant', ''), date: READ_AGAIN }
  return /^Fiche Google .*heures d’ouverture/.test(String(label || '').replace(/\u00a0/g, ' ')) && source.date === '2026-10-27' ? { ...source, date: READ_AGAIN } : source
}

// Off the menu until next year: « Remettre » in Studio › Produits › Retirés brings it back in one tap.
export const OUT_OF_SEASON = ['gateau-d-halloween']

// Pinterest's code for cocovanille.ca (Studio › Plus › Google, Pinterest et Meta).
export const PINTEREST_CODE = '2a79404d8a417e17795528e58cf52c41'
