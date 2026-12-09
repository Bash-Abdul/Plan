import { BadRequestException } from '@nestjs/common'
import { requireDate } from '../planner/dates.js'
import type { RepeatRule, SeriesPlan, SeriesVersion } from './recurrence.types.js'

export function planSeries(
  startDate: string,
  repeat: RepeatRule,
  timing?: Partial<
    Pick<SeriesPlan, 'time' | 'timezone' | 'durationMins' | 'allDayDays' | 'deadlineOffset'>
  >,
): SeriesPlan {
  requireDate(startDate)
  const until = repeat.until ? requireDate(repeat.until) : null
  if (until && until < startDate)
    throw new BadRequestException('The repeat end cannot precede its start')
  if (repeat.weekdays?.length && repeat.frequency !== 'weekly') {
    throw new BadRequestException('Selected weekdays require weekly repetition')
  }
  return {
    startDate,
    until,
    frequency: repeat.frequency,
    weekdays: [...(repeat.weekdays ?? [])].sort((a, b) => a - b),
    time: timing?.time ?? null,
    timezone: timing?.timezone ?? null,
    durationMins: timing?.durationMins ?? null,
    allDayDays: timing?.allDayDays ?? null,
    deadlineOffset: timing?.deadlineOffset ?? null,
  }
}

export function happensOn(version: SeriesVersion, date: string): boolean {
  if (
    date < version.effectiveOn ||
    date < version.startDate ||
    (version.endsBefore && date >= version.endsBefore) ||
    (version.until && date > version.until)
  )
    return false

  switch (version.frequency) {
    case 'once':
      return date === version.startDate
    case 'daily':
      return true
    case 'weekly': {
      const weekday = (value: string) => new Date(value + 'T00:00:00Z').getUTCDay()
      return (version.weekdays.length ? version.weekdays : [weekday(version.startDate)]).includes(
        weekday(date),
      )
    }
    case 'monthly':
      return date.slice(8) === version.startDate.slice(8)
  }
}

export function repeatRule(version: SeriesPlan | null): RepeatRule | null {
  return (
    version && { frequency: version.frequency, weekdays: version.weekdays, until: version.until }
  )
}
