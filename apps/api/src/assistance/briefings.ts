import type { CurrencyTotal } from '../money/money.types.js'
import { shiftDate } from '../planner/dates.js'
import { asInstant, startOfDate } from '../planner/timezones.js'
import type { ScheduledActivity } from '../schedule/schedule.types.js'
import type { AssistanceCandidate, AssistancePreferences } from './assistance.types.js'

export const BRIEFING_TITLES = {
  morning: 'Your morning briefing',
  evening: 'Your evening review',
  weekly: 'Your weekly review',
  monthly: 'Your monthly summary',
} as const

type BriefingKind = keyof typeof BRIEFING_TITLES

const activityLabels = {
  event: 'appointment',
  task: 'task',
  deadline: 'deadline',
  habit: 'habit check-in',
  commitment: 'commitment',
  routine: 'routine',
  activity: 'activity',
  workout: 'workout',
  shopping: 'shopping list',
  meal: 'planned meal',
  bill: 'payment',
  review: 'note review',
} satisfies Record<ScheduledActivity['kind'], string>

function breakdown(activities: ScheduledActivity[]): string {
  const counts = new Map<ScheduledActivity['kind'], number>()
  for (const { kind } of activities) counts.set(kind, (counts.get(kind) ?? 0) + 1)
  return [...counts]
    .map(
      ([kind, count]) =>
        count +
        ' ' +
        (count === 1
          ? activityLabels[kind]
          : kind === 'activity'
            ? 'activities'
            : activityLabels[kind] + 's'),
    )
    .join(', ')
}

const EMAIL_DETAIL_KINDS = new Set<ScheduledActivity['kind']>([
  'event',
  'task',
  'deadline',
  'workout',
  'commitment',
])

function emailDetails(activities: ScheduledActivity[]): string[] {
  return activities
    .filter(({ kind }) => EMAIL_DETAIL_KINDS.has(kind))
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || (a.time ?? '99:99').localeCompare(b.time ?? '99:99'),
    )
    .slice(0, 6)
    .map(({ date, time, title, kind }) =>
      [date, time, activityLabels[kind], title.replace(/[\p{Cc}\p{Cf}]/gu, ' ').slice(0, 120)]
        .filter(Boolean)
        .join(' · '),
    )
}

function done(item: ScheduledActivity): boolean {
  return item.state === 'completed' || item.state === 'paid'
}

function countLine(count: number, label: string): string | undefined {
  return count ? count + ' ' + label : undefined
}

function formatAmount(minor: string, currency: string, locale: string): string {
  const format = new Intl.NumberFormat(locale, { style: 'currency', currency })
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2
  const factor = 10n ** BigInt(digits)
  const value = BigInt(minor)
  const absolute = value < 0n ? -value : value
  const whole = absolute / factor
  const fraction = (absolute % factor).toString().padStart(digits, '0')
  const decimal = new Intl.NumberFormat(locale, { useGrouping: false })
  return format
    .formatToParts(value < 0n ? (whole ? -whole : -0) : whole)
    .map((part) =>
      part.type === 'fraction'
        ? [...fraction].map((digit) => decimal.format(Number(digit))).join('')
        : part.value,
    )
    .join('')
}

export function briefings(input: {
  userId: string
  now: Date
  zone: string
  today: string
  weekStart: string
  monthStart: string
  previousMonth: string
  settings: AssistancePreferences
  activities: ScheduledActivity[]
  overdue: number
  unscheduled: number
  conflicts: number
  checkInMissing: boolean
  monthlyTotals: CurrencyTotal[]
  locale: string
}): AssistanceCandidate[] {
  const { userId, now, zone, today, weekStart, monthStart, previousMonth, settings, activities } =
    input
  if (settings.level === 'essential') return []
  const tomorrow = shiftDate(today, 1)
  const previousWeek = shiftDate(weekStart, -7)
  const dated = (from: string, to: string) =>
    activities.filter(({ date }) => date >= from && date < to)
  const day = dated(today, tomorrow)
  const nextDay = dated(tomorrow, shiftDate(tomorrow, 1))
  const output: AssistanceCandidate[] = []
  function add(
    kind: BriefingKind,
    period: string,
    time: string | null,
    until: string,
    lines: (string | undefined)[],
    activitiesForEmail: ScheduledActivity[] = [],
    privateLines?: string[],
    plannedDay = today,
  ): void {
    if (!time || lines.every((line) => !line)) return
    const eligibleAt = asInstant(plannedDay + 'T' + time, zone, false)
    const expiresAt = startOfDate(until, zone)
    if (now >= expiresAt) return
    output.push({
      userId,
      key: kind + ':' + period,
      kind,
      domain: null,
      sourceId: null,
      occurrenceDate: today,
      priority: 'balanced',
      title: BRIEFING_TITLES[kind],
      eligibleAt,
      expiresAt,
      href: '/today?date=' + today,
      interrupt: true,
      privateLines,
      ...(settings.detailedEmailBriefings && { emailDetails: emailDetails(activitiesForEmail) }),
      lines: lines.filter((line): line is string => Boolean(line)),
    })
  }

  const unpaid = dated(today, shiftDate(today, 7)).filter(
    (item) => item.kind === 'bill' && !done(item),
  )
  const stillOpen = day.filter((item) => !done(item))
  if (settings.frequency !== 'weekly') {
    add(
      'morning',
      today,
      settings.morningAt,
      tomorrow,
      [
        stillOpen.length ? 'On your plan today: ' + breakdown(stillOpen) : undefined,
        countLine(input.overdue, 'overdue tasks to review'),
        countLine(unpaid.length, 'upcoming payments this week'),
        countLine(input.conflicts, 'scheduling overlaps to review'),
      ],
      stillOpen,
    )
    add(
      'evening',
      today,
      settings.eveningAt,
      tomorrow,
      [
        countLine(day.filter(done).length, 'activities completed'),
        stillOpen.length ? 'Still on your plan: ' + breakdown(stillOpen) : undefined,
        nextDay.length ? 'On your plan tomorrow: ' + breakdown(nextDay) : undefined,
        input.checkInMissing && day.length ? 'You can log a check-in from Today.' : undefined,
      ],
      [...stillOpen, ...nextDay],
    )
  }
  const weekday = new Date(today + 'T12:00Z').getUTCDay()
  const daysSinceReview = (weekday - settings.weeklyDay + 7) % 7
  const reviewDay = shiftDate(today, -daysSinceReview)
  if (daysSinceReview <= 1) {
    const reportEnd = reviewDay < weekStart ? previousWeek : weekStart
    const reportStart = shiftDate(reportEnd, -7)
    const previous = dated(reportStart, reportEnd).filter(done)
    const upcoming = dated(tomorrow, shiftDate(today, 8)).filter((item) => !done(item))
    add(
      'weekly',
      reportStart,
      settings.weeklyAt,
      shiftDate(reviewDay, 2),
      [
        previous.length ? 'In the last complete week: ' + breakdown(previous) : undefined,
        upcoming.length ? 'In the next seven days: ' + breakdown(upcoming) : undefined,
        countLine(input.overdue, 'overdue tasks to review'),
        countLine(input.unscheduled, 'unscheduled tasks to plan'),
      ],
      upcoming,
      undefined,
      reviewDay,
    )
  }
  if (settings.monthly && today <= shiftDate(monthStart, 1)) {
    const previous = dated(previousMonth, monthStart).filter(done)
    add(
      'monthly',
      previousMonth,
      settings.morningAt ?? '08:00',
      shiftDate(monthStart, 2),
      [
        previous.length ? 'Last month you completed: ' + breakdown(previous) : undefined,
        countLine(input.monthlyTotals.length, 'currencies with recorded budget or money activity'),
      ],
      [],
      input.monthlyTotals.slice(0, 8).map(({ currency, incomeMinor, spentMinor, budgetMinor }) => {
        const amount = (minor: string) => formatAmount(minor, currency, input.locale)
        return (
          currency +
          ' · ' +
          amount(incomeMinor) +
          ' received · ' +
          amount(spentMinor) +
          ' spent' +
          (budgetMinor ? ' · ' + amount(budgetMinor) + ' budget' : '')
        )
      }),
      monthStart,
    )
  }
  return output
}
