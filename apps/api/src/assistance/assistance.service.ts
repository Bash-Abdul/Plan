import { EmailDeliveriesRepository } from '../email/email-deliveries.repository.js'
import { AssistanceWakeupService } from './assistance-wakeup.service.js'
import { Injectable, NotFoundException } from '@nestjs/common'
import { EmailService } from '../email/email.service.js'
import { ProviderError } from '../email/email-transport.js'
import { FitnessService } from '../fitness/fitness.service.js'
import { JobQueue } from '../jobs/job-queue.js'
import { MoneyService } from '../money/money.service.js'
import { NotificationsService } from '../notifications/notifications.service.js'
import { localDate, shiftDate } from '../planner/dates.js'
import { localDateTime, startOfDate } from '../planner/timezones.js'
import { PushService } from '../push/push.service.js'
import { ScheduleService } from '../schedule/schedule.service.js'
import { CareProductsService } from '../self-care/care-products.service.js'
import { CheckInsService } from '../self-care/check-ins.service.js'
import { TasksService } from '../tasks/tasks.service.js'
import { UsersService } from '../users/users.service.js'
import type { ModuleIdentifier } from '../users/workspace.types.js'
import { plannerCandidates, quietUntil } from './assistance-policy.js'
import { AssistancePreferencesService } from './assistance-preferences.service.js'
import { AssistanceScanRepository } from './assistance-scan.repository.js'
import type {
  AssistanceCandidate,
  AssistanceInsight,
  AssistanceKind,
  AssistancePreferences,
} from './assistance.types.js'

import { briefings } from './briefings.js'
import { AssistanceDispatchRepository } from './assistance-dispatch.repository.js'

const MINUTE = 60_000
const SAME_REMINDER_WINDOW = 5 * MINUTE
const OVERDUE_GROUPS = ['overdue-tasks', 'overdue-bills'] as const
const INSIGHT_ORDER: AssistanceKind[] = [
  'overdue-tasks',
  'overdue-bills',
  'deadline-today',
  'schedule-conflict',
  'deadline-soon',
  'bill-soon',
  'missed-workout',
  'missed-commitments',
  'budget-threshold',
  'note-review',
  'low-stock',
  'shopping',
  'unfinished-plan',
  'task-backlog',
]

interface Evaluation {
  preference: AssistancePreferences
  timezone: string
  visibleModules: string
  firstDayOfWeek: number
  candidates: AssistanceCandidate[]
}

@Injectable()
export class AssistanceService {
  constructor(
    private readonly wakeup: AssistanceWakeupService,
    private readonly emailDeliveries: EmailDeliveriesRepository,
    private readonly preferences: AssistancePreferencesService,
    private readonly repository: AssistanceScanRepository,
    private readonly users: UsersService,
    private readonly schedule: ScheduleService,
    private readonly tasks: TasksService,
    private readonly fitness: FitnessService,
    private readonly money: MoneyService,
    private readonly products: CareProductsService,
    private readonly checkIns: CheckInsService,
    private readonly notifications: NotificationsService,
    private readonly jobs: JobQueue,
    private readonly dispatches: AssistanceDispatchRepository,
    private readonly mail: EmailService,
    private readonly push: PushService,
  ) {}

  async evaluate(userId: string, now = new Date()): Promise<Evaluation> {
    const [preference, { timezone, firstDayOfWeek, locale }, workspace] = await Promise.all([
      this.preferences.get(userId),
      this.users.getPreferences(userId),
      this.users.getModules(userId),
    ])
    const modules = new Set(
      workspace.modules.filter(({ enabled }) => enabled).map(({ moduleId }) => moduleId),
    )
    const visibleModules = [...modules].sort().join(',')
    if (!preference.enabled)
      return { preference, timezone, visibleModules, firstDayOfWeek, candidates: [] }
    const enabled = (moduleId: ModuleIdentifier) =>
      modules.has(moduleId) && preference.domains.includes(moduleId)
    const today = localDate(timezone, now)
    const tomorrow = shiftDate(today, 1)
    const weekday = new Date(today + 'T12:00Z').getUTCDay()
    const weekStart = shiftDate(today, -((weekday - firstDayOfWeek + 7) % 7))
    const month = today.slice(0, 7)
    const first = month + '-01'
    const nextMonth = new Date(first + 'T12:00Z')
    nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1)
    const previousMonth = shiftDate(first, -1).slice(0, 7) + '-01'
    const [schedule, pending, backlog, products, checkIns, training, money, monthlyMoney] =
      await Promise.all([
        this.schedule.list(
          userId,
          { from: shiftDate(today, -63), to: shiftDate(today, 9) },
          preference.domains,
        ),
        enabled('tasks') ? this.tasks.unfinishedBefore(userId, today, 100) : null,
        enabled('tasks') && preference.level !== 'essential'
          ? this.tasks.unscheduledOpen(userId)
          : [],
        enabled('self-care') &&
        preference.level === 'detailed' &&
        preference.stockThreshold !== null
          ? this.products.list(userId)
          : [],
        enabled('self-care') && preference.level !== 'essential' && preference.checkInAt
          ? this.checkIns.list(userId, today, tomorrow)
          : null,
        enabled('fitness') && preference.level === 'detailed'
          ? this.fitness.period(userId, weekStart, shiftDate(weekStart, 7))
          : null,
        enabled('money')
          ? this.money.period(userId, {
              from: first,
              to: nextMonth.toISOString().slice(0, 10),
              month,
            })
          : null,
        enabled('money') &&
        preference.monthly &&
        today <= shiftDate(first, 1) &&
        preference.level !== 'essential'
          ? this.money.period(userId, {
              from: previousMonth,
              to: first,
              month: previousMonth.slice(0, 7),
            })
          : null,
      ])
    const activities = schedule.items.filter((item) => enabled(item.domain))
    const candidates = plannerCandidates({
      userId,
      now,
      zone: timezone,
      settings: preference,
      activities,
      weekStart,
      month,
      overdue: [
        ...(pending?.items ?? []).flatMap((task) =>
          task.overdue && task.deadline
            ? [{ id: task.id, title: task.title, deadline: task.deadline }]
            : [],
        ),
        ...activities.flatMap((item) =>
          item.occurrenceDate && item.deadline && item.date < today && item.state === 'open'
            ? [
                {
                  id: item.sourceId + ':' + item.occurrenceDate,
                  title: item.title,
                  deadline: item.date,
                },
              ]
            : [],
        ),
      ],
      backlog,
      lowStock: products.filter(({ stock }) => stock <= (preference.stockThreshold ?? -1)),
      checkInMissing: checkIns !== null && checkIns.length === 0,
      training: training ? { logged: training.stats.logged, goal: training.goal } : null,
      budgets: money?.totals ?? [],
    })
    candidates.push(
      ...briefings({
        userId,
        now,
        zone: timezone,
        today,
        weekStart,
        monthStart: first,
        previousMonth,
        settings: preference,
        activities,
        overdue: (pending?.items ?? []).filter(({ overdue }) => overdue).length,
        unscheduled: backlog.length,
        conflicts: candidates.filter(({ kind }) => kind === 'schedule-conflict').length,
        checkInMissing: checkIns !== null && checkIns.length === 0,
        monthlyTotals: monthlyMoney?.totals ?? [],
        locale,
      }),
    )
    return { preference, timezone, visibleModules, firstDayOfWeek, candidates }
  }

  async insights(userId: string, now = new Date()): Promise<{ items: AssistanceInsight[] }> {
    const { candidates, timezone } = await this.evaluate(userId, now)
    const today = localDate(timezone, now)
    const relevant = candidates.filter(
      ({ kind, eligibleAt, occurrenceDate }) =>
        INSIGHT_ORDER.includes(kind) &&
        (eligibleAt <= now ||
          kind === 'deadline-today' ||
          kind === 'overdue-tasks' ||
          kind === 'overdue-bills' ||
          (kind === 'bill-soon' && occurrenceDate <= shiftDate(today, 7))),
    )
    relevant.sort((a, b) => INSIGHT_ORDER.indexOf(a.kind) - INSIGHT_ORDER.indexOf(b.kind))
    const unique = new Map<string, AssistanceInsight>()
    for (const { key, kind, title, href, domain, occurrenceDate } of relevant) {
      const identity = kind + ':' + href
      if (!unique.has(identity))
        unique.set(identity, { key, kind, title, href, domain, occurrenceDate })
      if (unique.size === 5) break
    }
    return { items: [...unique.values()] }
  }

  async sweep(now = new Date()): Promise<void> {
    await this.repository.atomically(async () => {
      const due = await this.repository.due(now)
      for (const { userId } of due) {
        await this.jobs.send('assistance-evaluate', { userId })
        await this.repository.defer(userId, new Date(now.getTime() + 10 * MINUTE))
      }
    })
  }

  async deliver(userId: string, now = new Date()): Promise<void> {
    // Domain projections run independently of the short write transaction.
    const evaluation = await this.evaluate(userId, now)
    const { preference, timezone } = evaluation
    if (!preference.enabled || (!preference.inApp && !preference.email && !preference.push)) return
    await this.repository.atomically(async () => {
      if (!(await this.repository.lockEnabled(userId))) return
      const current = await this.preferences.get(userId)
      const userPreference = await this.users.getPreferences(userId)
      const workspace = await this.users.getModules(userId)
      const visible = workspace.modules
        .filter(({ enabled }) => enabled)
        .map(({ moduleId }) => moduleId)
      if (
        JSON.stringify(preference) !== JSON.stringify(current) ||
        userPreference.timezone !== timezone ||
        userPreference.firstDayOfWeek !== evaluation.firstDayOfWeek ||
        visible.sort().join(',') !== evaluation.visibleModules
      )
        return
      const quietEnds = quietUntil(now, timezone, preference)
      if (quietEnds) {
        await this.repository.defer(userId, quietEnds)
        return
      }

      const exactWindow = evaluation.candidates
        .filter(
          ({ kind, eligibleAt }) =>
            (kind === 'appointment' ||
              kind === 'workout' ||
              kind === 'deadline-today' ||
              kind === 'deadline-soon') &&
            eligibleAt > now &&
            eligibleAt.getTime() <= now.getTime() + 15 * MINUTE,
        )
        .sort((a, b) => a.eligibleAt.getTime() - b.eligibleAt.getTime())[0]
      if (exactWindow) await this.wakeup.at(userId, exactWindow.eligibleAt)

      const eligible = this.ready(evaluation, now)
      if (preference.inApp) {
        const sent = await this.repository.sentKeys(
          userId,
          eligible.map(({ key }) => key),
        )
        const ready = eligible.filter(({ key }) => !sent.has(key)).slice(0, 20)
        const manual = await this.manualOverlaps(userId, ready, now, timezone)
        const cooldown = new Date(now.getTime() - 24 * 60 * MINUTE)
        for (const candidate of ready) {
          if (
            OVERDUE_GROUPS.some((kind) => kind === candidate.kind) &&
            (await this.repository.recentGroup(userId, candidate.kind, cooldown))
          )
            continue
          if (!manual(candidate, 'inApp')) {
            const lines = [...(candidate.lines ?? []), ...(candidate.privateLines ?? [])]
            await this.notifications.createAutomatic({ ...candidate, lines })
          }
        }
      }
      if (preference.email) {
        const email = eligible.filter((candidate) => this.emailCopy(candidate, preference))
        await this.queueChannel(userId, 'email', email, now, timezone)
      }
      if (preference.push && (await this.push.canSend(userId, now))) {
        await this.queueChannel(
          userId,
          'push',
          eligible.filter((candidate) => this.pushEligible(candidate)),
          now,
          timezone,
        )
      }
    })
  }

  private ready(
    { preference, timezone, candidates }: Evaluation,
    now: Date,
  ): AssistanceCandidate[] {
    const today = localDate(timezone, now)
    const clock = localDateTime(now.toISOString(), timezone).slice(11)
    const weekday = new Date(today + 'T12:00Z').getUTCDay()
    return candidates.filter((candidate) => {
      if (!candidate.interrupt || candidate.eligibleAt > now || candidate.expiresAt <= now)
        return false
      if (
        candidate.lines ||
        candidate.priority === 'essential' ||
        preference.frequency === 'as-needed'
      )
        return true
      if (preference.frequency === 'daily') return clock >= (preference.morningAt ?? '08:00')
      return weekday === preference.weeklyDay && clock >= (preference.weeklyAt ?? '18:00')
    })
  }

  private pushEligible(candidate: AssistanceCandidate): boolean {
    return candidate.priority === 'essential' || Boolean(candidate.lines)
  }

  private async queueChannel(
    userId: string,
    channel: 'email' | 'push',
    candidates: AssistanceCandidate[],
    now: Date,
    zone: string,
  ): Promise<void> {
    const reserved = await this.dispatches.reserved(
      userId,
      channel,
      candidates.map(({ key }) => key),
    )
    const ready = candidates.filter(({ key }) => !reserved.has(key)).slice(0, 10)
    const manual = await this.manualOverlaps(userId, ready, now, zone)
    const dayStart = startOfDate(localDate(zone, now), zone)
    for (const candidate of ready) {
      if (
        OVERDUE_GROUPS.some((kind) => kind === candidate.kind) &&
        (await this.dispatches.groupReserved(userId, channel, candidate.kind, dayStart))
      )
        continue
      if (manual(candidate, channel === 'email' ? 'email' : 'inApp')) continue
      const id = await this.dispatches.reserve(candidate, channel)
      if (id)
        await this.jobs.send(
          channel === 'email' ? 'assistance-email' : 'assistance-push',
          { id },
          { id },
        )
    }
  }

  private async manualOverlaps(
    userId: string,
    candidates: AssistanceCandidate[],
    now: Date,
    zone: string,
  ): Promise<(candidate: AssistanceCandidate, channel: 'inApp' | 'email') => boolean> {
    if (!candidates.length) return () => false
    const earliest = Math.min(...candidates.map(({ eligibleAt }) => eligibleAt.getTime()))
    const channels = await this.notifications.preferences(userId)
    const sources = [...new Set(candidates.flatMap(({ sourceId }) => (sourceId ? [sourceId] : [])))]
    const definitions = await this.repository.activeManualDefinitions(userId, sources)
    const manual = await this.repository.overlappingManual(
      userId,
      sources,
      new Date(
        Math.min(earliest, startOfDate(localDate(zone, now), zone).getTime()) -
          SAME_REMINDER_WINDOW,
      ),
      new Date(now.getTime() + SAME_REMINDER_WINDOW),
    )
    return (candidate, channel) => {
      if (!channels[channel] || !candidate.sourceId) return false
      const sameTime = (due: number) =>
        Math.abs(due - candidate.eligibleAt.getTime()) <= SAME_REMINDER_WINDOW
      return (
        manual.some(
          ({ occurrenceDate, dueAt, reminder }) =>
            reminder[channel] &&
            reminder.sourceId === candidate.sourceId &&
            occurrenceDate === candidate.manualOccurrenceDate &&
            sameTime(dueAt.getTime()),
        ) ||
        definitions.some((definition) => {
          if (
            !definition[channel] ||
            definition.sourceId !== candidate.sourceId ||
            (definition.occurrenceDate &&
              definition.occurrenceDate !== candidate.manualOccurrenceDate)
          )
            return false
          const anchor = candidate.manualAnchorAt ? Date.parse(candidate.manualAnchorAt) : null
          const explicit = definition.explicitAt?.getTime()
          if (explicit !== undefined)
            return (anchor === null || explicit <= anchor) && sameTime(explicit)
          return (
            anchor !== null &&
            definition.offsetMinutes !== null &&
            sameTime(anchor - definition.offsetMinutes * MINUTE)
          )
        })
      )
    }
  }

  private emailCopy(
    candidate: AssistanceCandidate,
    settings: AssistancePreferences,
  ): { subject: string; lines: string[] } | null {
    if (candidate.lines && settings.emailBriefings)
      return {
        subject: candidate.title,
        lines: [
          ...candidate.lines,
          ...(settings.detailedEmailBriefings ? (candidate.emailDetails ?? []) : []),
        ],
      }
    if (
      settings.emailPayments &&
      (candidate.kind === 'bill-soon' || candidate.kind === 'overdue-bills')
    )
      return {
        subject: 'A Dayfold payment reminder',
        lines: ['Open Dayfold to review an upcoming or outstanding payment.'],
      }
    if (
      settings.emailDeadlines &&
      (candidate.kind === 'deadline-today' || candidate.kind === 'deadline-soon')
    )
      return {
        subject: 'A Dayfold deadline reminder',
        lines: ['Open Dayfold to review an approaching deadline.'],
      }
    return null
  }

  async deliverEmail(id: string, lastAttempt: boolean, now = new Date()): Promise<void> {
    const record = await this.dispatches.get(id, 'email')
    if (!record || record.finishedAt) return
    if (record.expiresAt <= now || !record.user.emailVerified) {
      await this.dispatches.finish(id, now)
      return
    }
    const evaluation = await this.evaluate(record.userId, now)
    const { preference, timezone } = evaluation
    const candidate = this.ready(evaluation, now).find(({ key }) => key === record.key)
    const copy = candidate && this.emailCopy(candidate, preference)
    if (!preference.email || !candidate || !copy) {
      await this.dispatches.finish(id, now)
      return
    }
    const quietEnds = quietUntil(now, timezone, preference)
    if (quietEnds) {
      if (quietEnds < record.expiresAt)
        await this.jobs.send('assistance-email', { id }, { startAfter: quietEnds })
      else await this.dispatches.finish(id, now)
      return
    }
    const manual = await this.manualOverlaps(record.userId, [candidate], now, timezone)
    if (manual(candidate, 'email')) {
      await this.dispatches.finish(id, now)
      return
    }
    try {
      const providerId = await this.mail.planner(
        record.user.email,
        copy.subject,
        copy.lines,
        candidate.href,
        id,
      )
      await this.emailDeliveries.atomically(async () => {
        await this.emailDeliveries.lockProvider(providerId)
        await this.emailDeliveries.acceptAssistance(id, providerId, now)
        const previous = await this.emailDeliveries.latestEvent(providerId)
        if (previous) await this.emailDeliveries.applyEvent(previous)
      })
    } catch (error) {
      if (lastAttempt || (error instanceof ProviderError && !error.retryable))
        await this.emailDeliveries.failAssistance(id, now)
      if (error instanceof ProviderError && !error.retryable) return
      throw error
    }
  }
  async deliverPush(id: string, lastAttempt: boolean, now = new Date()): Promise<void> {
    const record = await this.dispatches.get(id, 'push')
    if (!record || record.finishedAt) return
    if (record.expiresAt <= now) {
      await this.dispatches.finish(id, now)
      return
    }
    const evaluation = await this.evaluate(record.userId, now)
    const { preference, timezone } = evaluation
    const candidate = this.ready(evaluation, now).find(({ key }) => key === record.key)
    if (!preference.push || !candidate || !this.pushEligible(candidate)) {
      await this.dispatches.finish(id, now)
      return
    }
    const quietEnds = quietUntil(now, timezone, preference)
    if (quietEnds && quietEnds < record.expiresAt) {
      await this.jobs.send('assistance-push', { id }, { startAfter: quietEnds })
      return
    }
    const manual = await this.manualOverlaps(record.userId, [candidate], now, timezone)
    if (!quietEnds && !manual(candidate, 'inApp')) {
      try {
        await this.push.deliver(record.userId, id, record.expiresAt, now)
      } catch (error) {
        if (lastAttempt) await this.dispatches.finish(id, now)
        throw error
      }
    }
    await this.dispatches.finish(id, now)
  }

  async pushNotice(userId: string, id: string, now = new Date()): Promise<{ href: string }> {
    const record = await this.dispatches.get(id, 'push')
    if (
      record?.userId !== userId ||
      record.expiresAt <= now ||
      !(await this.push.canSend(userId, now))
    )
      throw new NotFoundException('Notification unavailable')
    const { preference, candidates } = await this.evaluate(userId, now)
    const current = candidates.find(({ key }) => key === record.key)
    if (!preference.push || !current) throw new NotFoundException('Notification unavailable')
    return { href: current.href }
  }
}
