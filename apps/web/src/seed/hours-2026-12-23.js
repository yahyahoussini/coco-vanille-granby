// The shop's hours as its Google Business Profile shows them, read on 2026-12-23 at 13:50 UTC (Google Maps, listing
// « Pâtisserie Cocovanille », 3 Rue Court, Granby). Regular week: Monday and Tuesday closed, Wednesday to Saturday
// 8:30 to 17:30, Sunday 9:30 to 16:00. That week Google showed Friday as Christmas (holiday hours 10:00 to 14:00), so
// Friday's regular line is the one already on the site (8:30 to 17:30, the 2026-10-27 reading). Thursday and Saturday
// carried « Hours might differ » (Christmas Eve, Boxing Day) with the regular hours. Pure module: the unit tests read it.

export const HOURS_GOOGLE = [
  { day: 'Wednesday', opens: '08:30', closes: '17:30' },
  { day: 'Thursday', opens: '08:30', closes: '17:30' },
  { day: 'Friday', opens: '08:30', closes: '17:30' },
  { day: 'Saturday', opens: '08:30', closes: '17:30' },
  { day: 'Sunday', opens: '09:30', closes: '16:00' },
]

// Holiday hours the listing gives as such.
export const SPECIAL_DAYS_GOOGLE = [{ date: '2026-12-25T12:00:00.000Z', label: { fr: 'Noël', en: 'Christmas' }, state: 'special', opens: '10:00', closes: '14:00' }]

// The page sentences written from the old record said Sunday closed at 17 h (5 p.m.): the same words with 16 h (4 p.m.).
// Only a Sunday line is touched, never « 17 h 30 ».
const SP = '[\\s\\u00a0]'
const FR = new RegExp(`((?:dimanche|domingo)(?:${SP}de)?${SP}9${SP}h${SP}30${SP}(?:à|a)${SP})17(${SP}h)(?!${SP}?\\d)`, 'g')
const EN = new RegExp(`(Sunday(?:${SP}from)?${SP}9:30${SP}a\\.m\\.${SP}to${SP})5(${SP}p\\.m\\.)`, 'g')
export const fixSundayHours = (text) => (typeof text === 'string' ? text.replace(FR, '$116$2').replace(EN, '$14$2') : text)

// The same over a whole document (strings in objects and arrays); ids and other fields stay as they are.
export function fixSundayDeep(value) {
  if (typeof value === 'string') return fixSundayHours(value)
  if (Array.isArray(value)) return value.map(fixSundayDeep)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fixSundayDeep(v)]))
  return value
}
