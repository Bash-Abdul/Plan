import type { CalendarEvent } from './calendar-api'
import type { CalendarHoliday } from './calendar-holidays'

interface CalendarListEntry {
  key: string
  title: string
  date: string
  href: string
  holiday: boolean
}

export function calendarDayHref(date: string, holidays: string | null, record?: string): string {
  const params = new URLSearchParams({ date, view: 'day' })
  if (holidays) params.set('holidays', holidays)
  if (record) params.set('record', record)
  return '/calendar?' + params
}

export function calendarList(
  events: CalendarEvent[],
  holidays: CalendarHoliday[],
  from: string,
  region: string | null,
): CalendarListEntry[] {
  return [
    ...events.map((event) => {
      const date = event.displayStart < from ? from : event.displayStart
      return {
        key: 'event-' + event.id + ':' + (event.occurrenceDate ?? ''),
        title: event.title,
        date,
        href: calendarDayHref(date, region, event.id),
        holiday: false,
      }
    }),
    ...holidays.map(({ title, date }) => ({
      key: 'holiday-' + date + ':' + title,
      title,
      date,
      href: calendarDayHref(date, region),
      holiday: true,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date))
}
