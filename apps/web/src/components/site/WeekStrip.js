import { t } from '@/lib/i18n'
import { toMinutes } from '@/lib/studio/time'

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

// The week at a glance (home): one bar per day, as tall as the day is long, an empty ring on the days the shop is
// closed, today's bar in rose (TodayHours sets <html data-today>). A picture of the hours table beside it, so it is
// hidden from screen readers: the table says the same thing in words. No hours yet: nothing.
export function WeekStrip({ shop, locale }) {
  const rows = shop?.hours || []
  if (!rows.length) return null
  const s = t(locale)
  const minutes = (day) => rows.filter((h) => h.day === day).reduce((n, h) => n + Math.max(0, toMinutes(h.closes) - toMinutes(h.opens)), 0)
  const longest = Math.max(1, ...WEEK.map(minutes))
  return (
    <ul className="week" aria-hidden="true">
      {WEEK.map((day, i) => {
        const open = minutes(day)
        return (
          <li key={day} className={open ? 'week-day' : 'week-day is-closed'} data-days={day} style={{ '--i': i, '--open': (open / longest).toFixed(3) }}>
            <span className="week-bar">{open > 0 && <span className="week-fill" />}</span>
            <span className="week-name">{s.weekdays[day].charAt(0).toLocaleUpperCase()}</span>
          </li>
        )
      })}
    </ul>
  )
}
