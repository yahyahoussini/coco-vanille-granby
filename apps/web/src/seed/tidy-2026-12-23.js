// What the price list of 2026-12-07 and the hours of 2026-12-23 left behind, found by reading every page of the site
// after them: answers that still gave the classic cakes in inches (they now go by number of people) or 95 $ for 20
// people, the Yule-log pre-orders spoken of as open (they closed on December 18), the holiday hours, and the Journal's
// posts that quote the shop's hours. The new words live where a fresh install reads them (lib/facts-proposals.js,
// journal-posts.json); this module holds the old ones, so the data migration changes a text only while it is still the
// seed's own. Pure module: the unit tests read it.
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

// The Journal quotes the shop's hours with the day the Google listing was read: Sunday closes at 16 h, read on 2026-12-23.
// Only a sentence that gives the old Sunday hours changes, with the date beside it. The post then says « Mis à jour le
// 23 décembre 2026 » and, at its foot, what was updated.
export const POSTS_UPDATED = '2026-12-23'
export const POST_NOTE = {
  fr: 'Heures de la boutique mises à jour le 23 décembre 2026 (le dimanche, jusqu’à 16 h).',
  en: 'Shop hours updated on December 23, 2026 (Sunday until 4 p.m.).',
}
const S = '[\\s\\u00a0\\u202f]'
const FR_DAY = new RegExp(`27(${S})octobre(${S})2026`, 'g')
const EN_DAY = new RegExp(`October(${S})27,(${S})2026`, 'g')
export function fixPostText(text) {
  const next = fixSundayHours(text)
  return next === text ? text : next.replace(FR_DAY, '23$1décembre$22026').replace(EN_DAY, 'December$123,$22026')
}
export function fixPostDeep(value) {
  if (typeof value === 'string') return fixPostText(value)
  if (Array.isArray(value)) return value.map(fixPostDeep)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fixPostDeep(v)]))
  return value
}
// A source line: the hours, the day it was read, and no « relayée par l'exploitant » (the listing itself was read).
export function fixPostSource(source) {
  const label = fixSundayHours(source?.label)
  return label === source?.label ? source : { ...source, label: label.replace(', relayée par l’exploitant', ''), date: POSTS_UPDATED }
}

// Off the menu until next year: « Remettre » in Studio › Produits › Retirés brings it back in one tap.
export const OUT_OF_SEASON = ['gateau-d-halloween']

// Pinterest's code for cocovanille.ca (Studio › Plus › Google, Pinterest et Meta).
export const PINTEREST_CODE = '2a79404d8a417e17795528e58cf52c41'
