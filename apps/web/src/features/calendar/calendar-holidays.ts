import bankHolidays from './bank-holidays.json'

export const holidayRegions = [
  { value: 'england-and-wales', label: 'England & Wales' },
  { value: 'scotland', label: 'Scotland' },
  { value: 'northern-ireland', label: 'Northern Ireland' },
  { value: 'off', label: 'Off' },
] as const

export type HolidayRegion = (typeof holidayRegions)[number]['value']

export interface CalendarHoliday {
  date: string
  title: string
  kind: 'Bank holiday' | 'Observance'
}

const observances = [
  ['01-01', 'New Year’s Day'],
  ['12-24', 'Christmas Eve'],
  ['12-25', 'Christmas Day'],
  ['12-26', 'Boxing Day'],
  ['12-31', 'New Year’s Eve'],
] as const

export function readHolidayRegion(value: string | null): HolidayRegion {
  return holidayRegions.find((region) => region.value === value)?.value ?? holidayRegions[0].value
}

export function holidaysInRange(
  from: string,
  to: string,
  region: HolidayRegion,
): CalendarHoliday[] {
  if (region === 'off') return []

  const holidays = bankHolidays[region]
    .filter(({ date }) => date >= from && date < to)
    .map(({ date, title, notes }): CalendarHoliday => ({
      date,
      title: notes ? title + ' (' + notes.toLowerCase() + ')' : title,
      kind: 'Bank holiday',
    }))

  for (let year = Number(from.slice(0, 4)); year <= Number(to.slice(0, 4)); year += 1) {
    for (const [monthDay, title] of observances) {
      const date = String(year).padStart(4, '0') + '-' + monthDay
      if (
        date >= from &&
        date < to &&
        !holidays.some((holiday) => holiday.date === date && holiday.title === title)
      ) {
        holidays.push({ date, title, kind: 'Observance' })
      }
    }
  }

  return holidays.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title))
}
