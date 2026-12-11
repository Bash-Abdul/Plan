import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { EmailDeliveriesRepository } from '../email/email-deliveries.repository.js'
import { ProviderError } from '../email/email-transport.js'
import { EmailService } from '../email/email.service.js'
import { JobQueue } from '../jobs/job-queue.js'
import { NotificationsService } from '../notifications/notifications.service.js'
import { requireDate } from '../planner/dates.js'
import { asInstant } from '../planner/timezones.js'
import { UsersService } from '../users/users.service.js'
import { REMINDER_GRACE_MS, ReminderSourceService } from './reminder-source.service.js'
import type { ReminderTiming, WriteReminder } from './reminder.dto.js'
import type {
  ReminderDefinition,
  ReminderPlan,
  ReminderSettings,
  ReminderSource,
} from './reminder.types.js'
import { RemindersRepository } from './reminders.repository.js'
import type { PendingReminderDelivery } from './reminders.repository.js'

type ReminderView = Omit<ReminderDefinition, 'userId' | 'retired'>
const SCAN_INTERVAL_MS = 60_000
const MAX_EXPLICIT_DAYS = 366
const MAX_REMINDERS_PER_SOURCE = 5

function view({
  userId: _userId,
  retired: _retired,
  ...definition
}: ReminderDefinition): ReminderView {
  return definition
}

@Injectable()
export class RemindersService {
  constructor(
    private readonly reminders: RemindersRepository,
    private readonly sources: ReminderSourceService,
    private readonly users: UsersService,
    private readonly inbox: NotificationsService,
    private readonly jobs: JobQueue,
    private readonly mail: EmailService,
    private readonly emailDeliveries: EmailDeliveriesRepository,
  ) {}

  async list(userId: string, source: ReminderSource, sourceId: string): Promise<ReminderView[]> {
    return (await this.reminders.list(userId, source, sourceId)).map(view)
  }

  private async settings(
    userId: string,
    source: Pick<ReminderSettings, 'source' | 'sourceId'>,
    input: ReminderTiming,
    now: Date,
  ): Promise<ReminderSettings> {
    const hasOffset = typeof input.offsetMinutes === 'number'
    const hasTime = typeof input.localTime === 'string'
    if (hasOffset === hasTime)
      throw new BadRequestException('Choose either an offset or a local reminder time')
    if (!input.inApp && !input.email)
      throw new BadRequestException('Choose at least one delivery channel')
    const { timezone } = await this.users.getPreferences(userId)
    const explicitAt = input.localTime ? asInstant(input.localTime, timezone) : null
    if (
      explicitAt &&
      (explicitAt <= now || explicitAt.getTime() > now.getTime() + MAX_EXPLICIT_DAYS * 86_400_000)
    ) {
      throw new BadRequestException('Choose a future time within the next year')
    }
    const occurrenceDate = input.occurrenceDate ? requireDate(input.occurrenceDate) : null
    return {
      source: source.source,
      sourceId: source.sourceId,
      offsetMinutes: input.offsetMinutes ?? null,
      explicitAt,
      occurrenceDate,
      inApp: input.inApp,
      email: input.email,
    }
  }

  async create(userId: string, input: WriteReminder): Promise<ReminderView> {
    const now = new Date()
    const settings = await this.settings(userId, input, input, now)
    return this.reminders.atomically(async () => {
      await this.reminders.lockAccount(userId)
      if (
        (await this.reminders.list(userId, settings.source, settings.sourceId)).length >=
        MAX_REMINDERS_PER_SOURCE
      ) {
        throw new ConflictException('This activity already has five reminders')
      }
      const definition = await this.reminders.create(userId, settings)
      await this.sources.validate(definition, now)
      await this.schedule(definition, now)
      return view(definition)
    })
  }

  async replace(userId: string, id: string, input: ReminderTiming): Promise<ReminderView> {
    return this.reminders.atomically(async () => {
      await this.reminders.lock(id, userId)
      const previous = await this.reminders.find(id, userId)
      if (!previous) throw new NotFoundException('Reminder not found')
      const now = new Date()
      const settings = await this.settings(userId, previous, input, now)
      const updated = await this.reminders.update(id, settings)
      await this.sources.validate(updated, now)
      await this.schedule(updated, now)
      return view(updated)
    })
  }

  async cancel(userId: string, id: string): Promise<void> {
    await this.reminders.atomically(async () => {
      if (!(await this.reminders.lock(id, userId)))
        throw new NotFoundException('Reminder not found')
      await this.reminders.retire(id)
    })
  }

  private async schedule(definition: ReminderDefinition, now: Date): Promise<void> {
    const plans = await this.sources.plans(definition, now)
    const delivered = await this.reminders.deliveredDates(
      definition.id,
      new Date(now.getTime() - 7 * 86_400_000),
    )
    for (const plan of plans) {
      if (plan.occurrenceDate && delivered.has(plan.occurrenceDate)) continue
      const attempt = await this.reminders.dispatch(definition.id, plan)
      if (attempt.state === 'pending') {
        await this.jobs.send(
          'reminder-delivery',
          { id: attempt.id },
          {
            id: attempt.id,
            startAfter: plan.dueAt,
          },
        )
        // Queue the near-term occurrences and at most the next one beyond that window.
        if (plan.dueAt.getTime() > now.getTime() + 2 * 86_400_000) break
      }
    }
    await this.reminders.scanned(definition.id, new Date(now.getTime() + SCAN_INTERVAL_MS))
  }

  async sweep(): Promise<void> {
    const now = new Date()
    const ids = await this.reminders.scanIds(now)
    for (const id of ids) {
      await this.reminders.atomically(async () => {
        if (!(await this.reminders.lock(id))) return
        const definition = await this.reminders.find(id)
        if (definition) await this.schedule(definition, now)
      })
    }
  }

  private async currentPlan(
    delivery: PendingReminderDelivery,
    now: Date,
  ): Promise<ReminderPlan | undefined> {
    const scheduled = delivery.dueAt.getTime()
    if (now.getTime() < scheduled || now.getTime() > scheduled + REMINDER_GRACE_MS) return undefined
    return (await this.sources.plans(delivery.reminder, now)).find(
      (plan) =>
        plan.occurrenceDate === delivery.occurrenceDate && plan.dueAt.getTime() === scheduled,
    )
  }

  async deliver(id: string, now = new Date()): Promise<void> {
    const queued = await this.reminders.delivery(id)
    if (!queued || queued.state !== 'pending') return
    await this.reminders.atomically(async () => {
      if (!(await this.reminders.lock(queued.reminder.id))) return
      const delivery = await this.reminders.delivery(id)
      if (!delivery || delivery.state !== 'pending') return
      const plan = await this.currentPlan(delivery, now)
      if (!plan) {
        await this.reminders.setDeliveryState(id, 'cancelled')
        return
      }
      const { reminder } = delivery
      const channels = await this.inbox.preferences(reminder.userId)
      if (reminder.inApp && channels.inApp) {
        await this.inbox.create({
          userId: reminder.userId,
          deliveryId: id,
          title: plan.title,
          source: reminder.source,
          sourceId: reminder.sourceId,
          occurrenceDate: plan.sourceDate,
          moduleId: plan.module,
        })
      }
      if (reminder.email && channels.email) {
        const emailId = await this.emailDeliveries.create(id)
        await this.jobs.send('email-delivery', { id: emailId }, { id: emailId })
      }
      await this.reminders.setDeliveryState(id, 'handled')
    })
  }

  async deliverEmail(id: string, lastAttempt: boolean, now = new Date()): Promise<void> {
    const record = await this.emailDeliveries.get(id)
    if (!record || record.state !== 'pending') return
    const { reminder } = record.delivery
    const plan = await this.currentPlan(record.delivery, now)
    const channels = await this.inbox.preferences(reminder.userId)
    if (!plan || !reminder.email || !channels.email || !reminder.user.emailVerified) {
      await this.emailDeliveries.mark(id, 'cancelled')
      return
    }
    const params = new URLSearchParams({ record: reminder.sourceId })
    if (plan.sourceDate) params.set('date', plan.sourceDate)
    try {
      const providerId = await this.mail.reminder(
        reminder.user.email,
        '/' + plan.module + '?' + params.toString(),
        id,
      )
      await this.emailDeliveries.atomically(async () => {
        await this.emailDeliveries.lockProvider(providerId)
        await this.emailDeliveries.mark(id, 'accepted', providerId)
        const event = await this.emailDeliveries.latestEvent(providerId)
        if (event) await this.emailDeliveries.applyEvent(event)
      })
    } catch (error) {
      if (error instanceof ProviderError && !error.retryable) {
        await this.emailDeliveries.mark(id, 'failed')
        return
      }
      if (lastAttempt) await this.emailDeliveries.mark(id, 'failed')
      throw error
    }
  }
}
