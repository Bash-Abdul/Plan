import { BadRequestException } from '@nestjs/common'
import { Temporal } from '@js-temporal/polyfill'

export const LOCAL_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/

export function requireTimezone(timezone: string): string {
  try {
    if (/^[+-]/.test(timezone)) throw new RangeError()
    return new Intl.DateTimeFormat('en', { timeZone: timezone }).resolvedOptions().timeZone
  } catch {
    throw new BadRequestException('Use a named IANA timezone')
  }
}

export function asInstant(local: string, timezone: string, strict = true): Date {
  try {
    const date = Temporal.PlainDateTime.from(local)
    return new Date(
      date.toZonedDateTime(timezone, {
        disambiguation: strict ? 'reject' : 'compatible',
      }).epochMilliseconds,
    )
  } catch {
    throw new BadRequestException(
      'Use a valid, unambiguous local date and time in the event timezone',
    )
  }
}

export function startOfDate(day: string, timezone: string): Date {
  return new Date(Temporal.PlainDate.from(day).toZonedDateTime(timezone).epochMilliseconds)
}

export function localDateTime(instant: string, timezone: string): string {
  return Temporal.Instant.from(instant)
    .toZonedDateTimeISO(timezone)
    .toPlainDateTime()
    .toString({ smallestUnit: 'minute' })
}
