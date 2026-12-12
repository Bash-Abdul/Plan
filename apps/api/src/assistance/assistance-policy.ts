import { createHash } from 'node:crypto'
import { localDate, shiftDate } from '../planner/dates.js'
import { asInstant, localDateTime, startOfDate } from '../planner/timezones.js'
import type { ScheduledActivity } from '../schedule/schedule.types.js'
import type { ModuleIdentifier } from '../users/workspace.types.js'
import type { AssistanceCandidate, AssistancePreferences } from './assistance.types.js'

const MINUTE = 60_000
const RANK = { essential: 0, balanced: 1, detailed: 2 } as const
type CandidateInput = Pick<
  AssistanceCandidate,
  'kind' | 'priority' | 'title' | 'eligibleAt' | 'expiresAt' | 'interrupt'
>
type Reference = Pick<
  AssistanceCandidate,
  'domain' | 'sourceId' | 'occurrenceDate' | 'manualOccurrenceDate' | 'manualAnchorAt' | 'href'
>

export function quietUntil(now: Date, zone: string, settings: AssistancePreferences): Date | null {
  const { quietStart, quietEnd } = settings
  if (!quietStart || !quietEnd) return null
  const clock = localDateTime(now.toISOString(), zone).slice(11)
  const day = localDate(zone, now)
  if (quietStart < quietEnd) {
    return clock >= quietStart && clock < quietEnd
      ? asInstant(day + 'T' + quietEnd, zone, false)
      : null
  }
  if (clock >= quietStart) return asInstant(shiftDate(day, 1) + 'T' + quietEnd, zone, false)
  return clock < quietEnd ? asInstant(day + 'T' + quietEnd, zone, false) : null
}

function fingerprint(keys: string[]): string {
  return createHash('sha256')
    .update(JSON.stringify([...keys].sort()))
    .digest('hex')
    .slice(0, 24)
}

export function plannerCandidates(input: {
  userId: string
  now: Date
  zone: string
  settings: AssistancePreferences
  activities: ScheduledActivity[]
  overdue: { id: string; title: string; deadline: string }[]
  backlog: { id: string; title: string }[]
  lowStock: { id: string; name: string }[]
  checkInMissing: boolean
  training: { logged: number; goal: number } | null
  budgets: { currency: string; spentMinor: string; budgetMinor: string | null }[]
  weekStart: string
  month: string
}): AssistanceCandidate[] {
  const { userId, now, zone, settings, activities, weekStart, month } = input
  if (!settings.enabled) return []
  const day = localDate(zone, now)
  const tomorrow = shiftDate(day, 1)
  const todayAt = (time: string) => asInstant(day + 'T' + time, zone, false)
  const start = (date: string) => startOfDate(date, zone)
  const dayEnd = start(tomorrow)
  const output: AssistanceCandidate[] = []
  function add(
    reference: Reference,
    details: CandidateInput,
    key = reference.sourceId ?? reference.occurrenceDate,
  ): void {
    if (RANK[details.priority] > RANK[settings.level] || details.expiresAt <= now) return
    output.push({ ...reference, ...details, key: details.kind + ':' + key, userId })
  }
  const referenceFor = (item: ScheduledActivity): Reference => ({
    domain: item.domain,
    sourceId: item.sourceId,
    occurrenceDate: item.occurrenceDate ?? item.date,
    manualOccurrenceDate: item.occurrenceDate ?? '',
    manualAnchorAt: item.startsAt,
    href: item.href,
  })
  const group = (domain: ModuleIdentifier, href: string, details: CandidateInput, key: string) =>
    add({ domain, sourceId: null, occurrenceDate: day, href }, details, key)

  const open = activities.filter(({ state }) => state === 'open' || state === 'expected')
  const outstandingBills = open.filter(({ kind, date }) => kind === 'bill' && date < day)
  for (const item of open) {
    const ref = referenceFor(item)
    const dayKey = item.sourceId + ':' + ref.occurrenceDate
    const isDeadline = item.deadline && (item.kind === 'task' || item.kind === 'deadline')
    if (isDeadline && item.date >= day && item.date < shiftDate(day, 3)) {
      const dueToday = item.date === day
      const startDate = start(item.date)
      add(
        ref,
        {
          kind: dueToday ? 'deadline-today' : 'deadline-soon',
          priority: 'essential',
          title: (dueToday ? 'Due today: ' : 'Deadline approaching: ') + item.title,
          eligibleAt: dueToday
            ? todayAt('08:00')
            : new Date(startDate.getTime() - 24 * 60 * MINUTE),
          expiresAt: dueToday ? dayEnd : startDate,
          interrupt: true,
        },
        dayKey,
      )
    }
    if (item.kind === 'bill' && item.date >= day && item.date <= shiftDate(day, 7)) {
      for (const lead of [7, 1]) {
        const eligibleAt = start(shiftDate(item.date, -lead))
        const expiresAt =
          lead === 7 ? start(shiftDate(item.date, -1)) : start(shiftDate(item.date, 1))
        add(
          ref,
          {
            kind: 'bill-soon',
            priority: 'essential',
            title: 'Payment coming up: ' + item.title,
            eligibleAt,
            expiresAt,
            interrupt: true,
          },
          dayKey + ':' + lead,
        )
      }
    }
    if (
      item.startsAt &&
      ['event', 'workout', 'activity', 'commitment', 'habit'].includes(item.kind)
    ) {
      const instant = new Date(item.startsAt)
      add(
        ref,
        {
          kind:
            item.kind === 'event'
              ? 'appointment'
              : item.kind === 'workout'
                ? 'workout'
                : 'commitment',
          priority: item.kind === 'event' || item.kind === 'commitment' ? 'essential' : 'balanced',
          title: 'Coming up: ' + item.title,
          eligibleAt: new Date(instant.getTime() - 30 * MINUTE),
          expiresAt: instant,
          interrupt: true,
        },
        dayKey,
      )
    }
    if (item.kind === 'task' && item.date === day) {
      add(
        ref,
        {
          kind: 'unfinished-plan',
          priority: 'balanced',
          title: 'Still on your plan: ' + item.title,
          eligibleAt: todayAt('17:00'),
          expiresAt: dayEnd,
          interrupt: false,
        },
        dayKey + ':' + day,
      )
    }
    const routine = item.kind === 'routine' && item.date === day
    const review = item.kind === 'review' && item.date <= day
    const shopping = item.kind === 'shopping' && item.date <= day
    if (routine || review || shopping) {
      const kind = routine ? 'routine' : review ? 'note-review' : 'shopping'
      add(
        ref,
        {
          kind,
          priority: 'balanced',
          title: item.title + (review ? ' is due for review' : ' is still on your plan'),
          eligibleAt: routine ? todayAt('18:00') : start(item.date),
          expiresAt: dayEnd,
          interrupt: review,
        },
        dayKey,
      )
    }
    if (item.kind === 'workout' && item.date < day && item.date >= shiftDate(day, -7)) {
      add(
        ref,
        {
          kind: 'missed-workout',
          priority: 'balanced',
          title: 'Review your workout plan: ' + item.title,
          eligibleAt: start(shiftDate(item.date, 1)),
          expiresAt: start(shiftDate(item.date, 8)),
          interrupt: false,
        },
        dayKey,
      )
    }
  }

  const missed = open.filter(
    ({ kind, date }) =>
      (kind === 'commitment' || kind === 'habit') && date < day && date >= shiftDate(day, -7),
  )
  const lastMissed = missed.at(-1)
  if (lastMissed) {
    group(
      'rules',
      '/rules?date=' + lastMissed.date,
      {
        kind: 'missed-commitments',
        priority: 'balanced',
        title:
          missed.length === 1
            ? 'Review a missed commitment'
            : 'Review ' + missed.length + ' missed commitments',
        eligibleAt: todayAt('08:00'),
        expiresAt: dayEnd,
        interrupt: false,
      },
      fingerprint(missed.map(({ key }) => key)),
    )
  }

  const meals = open.filter(
    ({ kind, date }) => kind === 'meal' && date >= day && date < shiftDate(day, 7),
  )
  if (meals.length) {
    group(
      'groceries',
      '/groceries?date=' + day,
      {
        kind: 'meal-plan',
        priority: 'balanced',
        title: 'Review meals planned for the week',
        eligibleAt: todayAt('09:00'),
        expiresAt: dayEnd,
        interrupt: false,
      },
      weekStart,
    )
  }
  const habits = activities.filter(
    ({ kind, state, date }) =>
      kind === 'habit' && state === 'completed' && date >= weekStart && date <= day,
  )
  if (habits.length >= 3) {
    group(
      'rules',
      '/rules?date=' + day,
      {
        kind: 'consistency',
        priority: 'detailed',
        title: habits.length + ' habit check-ins this week',
        eligibleAt: start(day),
        expiresAt: dayEnd,
        interrupt: false,
      },
      weekStart,
    )
  }

  if (input.overdue.length) {
    group(
      'tasks',
      '/tasks',
      {
        kind: 'overdue-tasks',
        priority: 'essential',
        title:
          input.overdue.length + (input.overdue.length === 1 ? ' overdue task' : ' overdue tasks'),
        eligibleAt: todayAt('08:00'),
        expiresAt: dayEnd,
        interrupt: true,
      },
      fingerprint(input.overdue.map(({ id, deadline }) => id + ':' + deadline)),
    )
  }
  if (outstandingBills.length) {
    group(
      'money',
      '/money?date=' + day,
      {
        kind: 'overdue-bills',
        priority: 'essential',
        title:
          outstandingBills.length +
          (outstandingBills.length === 1 ? ' unpaid bill to review' : ' unpaid bills to review'),
        eligibleAt: todayAt('08:00'),
        expiresAt: dayEnd,
        interrupt: true,
      },
      fingerprint(outstandingBills.map(({ key }) => key)),
    )
  }
  if (input.backlog.length) {
    group(
      'tasks',
      '/tasks',
      {
        kind: 'task-backlog',
        priority: 'detailed',
        title: 'Review your unscheduled tasks',
        eligibleAt: todayAt('10:00'),
        expiresAt: dayEnd,
        interrupt: day === weekStart,
      },
      weekStart,
    )
  }
  if (input.lowStock.length) {
    group(
      'self-care',
      '/self-care?view=products',
      {
        kind: 'low-stock',
        priority: 'detailed',
        title:
          input.lowStock.length +
          (input.lowStock.length === 1
            ? ' care product is low on stock'
            : ' care products are low on stock'),
        eligibleAt: todayAt('10:00'),
        expiresAt: dayEnd,
        interrupt: false,
      },
      fingerprint(input.lowStock.map(({ id }) => id)),
    )
  }
  if (input.checkInMissing && settings.checkInAt) {
    group(
      'self-care',
      '/today#trackers',
      {
        kind: 'check-in',
        priority: 'balanced',
        title: 'Take a moment to check in',
        eligibleAt: todayAt(settings.checkInAt),
        expiresAt: dayEnd,
        interrupt: true,
      },
      day,
    )
  }
  if (input.training?.goal && input.training.logged > 0) {
    const { logged, goal } = input.training
    group(
      'fitness',
      '/fitness?date=' + day,
      {
        kind: 'training-goal',
        priority: 'detailed',
        title: logged + ' of ' + goal + ' workouts this week',
        eligibleAt: start(day),
        expiresAt: dayEnd,
        interrupt: false,
      },
      weekStart,
    )
  }
  for (const budget of input.budgets) {
    const limit = BigInt(budget.budgetMinor ?? 0)
    if (limit <= 0n) continue
    const percent = (BigInt(budget.spentMinor) * 100n) / limit
    if (percent < 80n) continue
    const threshold = percent >= 100n ? '100' : '80'
    group(
      'money',
      '/money?date=' + month + '-01',
      {
        kind: 'budget-threshold',
        priority: threshold === '100' ? 'essential' : 'balanced',
        title: 'Your ' + budget.currency + ' spending reached ' + threshold + '% of budget',
        eligibleAt: start(day),
        expiresAt: dayEnd,
        interrupt: true,
      },
      [month, budget.currency, threshold].join(':'),
    )
  }
  const timed = open
    .filter((item) => item.startsAt && item.endsAt && item.date >= day && item.date <= tomorrow)
    .sort((a, b) => (a.startsAt ?? '').localeCompare(b.startsAt ?? ''))
  let longest: ScheduledActivity | undefined
  for (const item of timed) {
    if (longest?.endsAt && item.startsAt && item.startsAt < longest.endsAt) {
      const expiry = new Date(item.startsAt)
      add(
        referenceFor(item),
        {
          kind: 'schedule-conflict',
          priority: 'balanced',
          title: 'Two timed commitments overlap',
          eligibleAt: new Date(expiry.getTime() - 24 * 60 * MINUTE),
          expiresAt: expiry,
          interrupt: false,
        },
        fingerprint([longest.key, item.key]),
      )
    }
    if (!longest || (item.endsAt ?? '') > (longest.endsAt ?? '')) longest = item
  }
  return output.sort(
    (a, b) =>
      RANK[a.priority] - RANK[b.priority] || a.eligibleAt.getTime() - b.eligibleAt.getTime(),
  )
}
