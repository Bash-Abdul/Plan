import { BadRequestException } from '@nestjs/common'

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
export const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/
export const DAY_MS = 86_400_000

export function requireDate(day: string): string {
  const instant = new Date(day + 'T00:00:00Z')
  if (
    !DATE_PATTERN.test(day) ||
    !Number.isFinite(instant.getTime()) ||
    instant.toISOString().slice(0, 10) !== day ||
    day < '0001-01-01'
  ) {
    throw new BadRequestException('Use a valid calendar date (YYYY-MM-DD)')
  }
  return day
}

export function shiftDate(day: string, days: number): string {
  const instant = new Date(day + 'T00:00:00Z')
  instant.setUTCDate(instant.getUTCDate() + days)
  const next = instant.toISOString().slice(0, 10)
  if (!DATE_PATTERN.test(next)) throw new BadRequestException('Calendar date is out of range')
  return next
}

export function requireRange(from: string, to: string, maxDays = 93): void {
  requireDate(from)
  requireDate(to)
  const span = (Date.parse(to) - Date.parse(from)) / DAY_MS
  if (span < 1 || span > maxDays)
    throw new BadRequestException(`Select a date range of 1 to ${maxDays} days`)
}

export function localDate(timezone: string, date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  return ['year', 'month', 'day']
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join('-')
}

export function requiredText(value: string): string {
  const text = value.trim()
  if (!text) throw new BadRequestException('Enter a non-blank name')
  return text
}
