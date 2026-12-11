import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import type { ReminderModule, ReminderSource } from '../reminders/reminder.types.js'
import type { ModuleIdentifier } from '../users/workspace.types.js'

export interface NotificationChannels {
  inApp: boolean
  email: boolean
}

export interface NotificationInput {
  userId: string
  deliveryId: string
  title: string
  source: ReminderSource
  sourceId: string
  occurrenceDate: string
  moduleId: ReminderModule
}

export interface Notice {
  lines: string[]
  title: string
  source: ReminderSource | null
  sourceId: string | null
  occurrenceDate: string
  target: string | null
  id: string
  moduleId: ModuleIdentifier | null
  createdAt: Date
  readAt: Date | null
}

@Injectable()
export class NotificationsRepository {
  constructor(private readonly db: Database) {}

  async preferences(userId: string): Promise<NotificationChannels> {
    return (
      (await this.db.persistence.notificationPreference.findUnique({
        where: { userId },
        select: { inApp: true, email: true },
      })) ?? { inApp: true, email: false }
    )
  }

  writePreferences(userId: string, channels: NotificationChannels): Promise<NotificationChannels> {
    return this.db.persistence.notificationPreference.upsert({
      where: { userId },
      create: { userId, ...channels },
      update: channels,
      select: { inApp: true, email: true },
    })
  }

  async create(input: NotificationInput): Promise<void> {
    const moduleId = input.moduleId === 'self-care' ? 'self_care' : input.moduleId
    await this.db.persistence.notification.createMany({
      data: { ...input, moduleId },
      skipDuplicates: true,
    })
  }

  async createAutomatic(input: {
    userId: string
    key: string
    title: string
    sourceId: string | null
    occurrenceDate: string
    domain: ModuleIdentifier | null
    href: string
    lines?: string[]
  }): Promise<void> {
    const { userId, key, title, sourceId, occurrenceDate, domain, href } = input
    await this.db.persistence.notification.createMany({
      data: {
        userId,
        automaticKey: key,
        title: title.slice(0, 120),
        sourceId,
        occurrenceDate,
        moduleId: domain === 'self-care' ? 'self_care' : domain,
        target: href,
        lines: input.lines ?? [],
      },
      skipDuplicates: true,
    })
  }

  async page(
    userId: string,
    limit: number,
    before?: { id: string; createdAt: Date },
  ): Promise<Notice[]> {
    const rows = await this.db.persistence.notification.findMany({
      where: {
        userId,
        OR: before
          ? [
              { createdAt: { lt: before.createdAt } },
              { createdAt: before.createdAt, id: { lt: before.id } },
            ]
          : undefined,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: {
        id: true,
        title: true,
        source: true,
        sourceId: true,
        occurrenceDate: true,
        moduleId: true,
        createdAt: true,
        target: true,
        lines: true,
        readAt: true,
      },
    })
    return rows.map((row) => ({
      ...row,
      moduleId: row.moduleId === 'self_care' ? 'self-care' : row.moduleId,
    }))
  }

  cursor(userId: string, id: string): Promise<{ id: string; createdAt: Date } | null> {
    return this.db.persistence.notification.findUnique({
      where: { id, userId },
      select: { id: true, createdAt: true },
    })
  }

  unread(userId: string): Promise<number> {
    return this.db.persistence.notification.count({ where: { userId, readAt: null } })
  }

  async availableSources(userId: string, notices: Notice[]): Promise<Set<string>> {
    const tasks = notices.flatMap((item) =>
      item.sourceId && (item.source === 'task' || (item.target && item.moduleId === 'tasks'))
        ? [item.sourceId]
        : [],
    )
    const events = notices.flatMap((item) =>
      item.sourceId && (item.source === 'event' || (item.target && item.moduleId === 'calendar'))
        ? [item.sourceId]
        : [],
    )
    const rules = notices.flatMap((item) =>
      item.sourceId &&
      (item.source === 'rule' ||
        (item.target && (item.moduleId === 'rules' || item.moduleId === 'self-care')))
        ? [item.sourceId]
        : [],
    )
    const workouts = notices.flatMap((item) =>
      item.sourceId && (item.source === 'workout' || (item.target && item.moduleId === 'fitness'))
        ? [item.sourceId]
        : [],
    )
    const targetIds = (moduleId: ModuleIdentifier) =>
      notices.flatMap((item) =>
        item.target && item.sourceId && item.moduleId === moduleId ? [item.sourceId] : [],
      )
    const bills = targetIds('money')
    const reviews = targetIds('notebook')
    const shopping = targetIds('groceries')
    const db = this.db.persistence
    const [taskRows, eventRows, workoutRows, ruleRows, billRows, reviewRows, shoppingRows] =
      await Promise.all([
        tasks.length
          ? db.task.findMany({ where: { userId, id: { in: tasks } }, select: { id: true } })
          : [],
        events.length
          ? db.calendarEvent.findMany({
              where: { userId, id: { in: events } },
              select: { id: true },
            })
          : [],
        workouts.length
          ? db.workoutPlan.findMany({
              where: { userId, id: { in: workouts } },
              select: { id: true },
            })
          : [],
        rules.length
          ? db.rule.findMany({ where: { userId, id: { in: rules } }, select: { id: true } })
          : [],
        bills.length
          ? db.moneyEntry.findMany({
              where: { userId, id: { in: bills }, retired: false },
              select: { id: true },
            })
          : [],
        reviews.length
          ? db.notebookPage.findMany({
              where: { notebook: { userId }, id: { in: reviews } },
              select: { id: true },
            })
          : [],
        shopping.length
          ? db.groceryList.findMany({
              where: { userId, id: { in: shopping } },
              select: { id: true },
            })
          : [],
      ])
    return new Set([
      ...workoutRows.map(({ id }) => 'workout:' + id),
      ...taskRows.map(({ id }) => 'task:' + id),
      ...eventRows.map(({ id }) => 'event:' + id),
      ...ruleRows.map(({ id }) => 'rule:' + id),
      ...billRows.map(({ id }) => 'money:' + id),
      ...reviewRows.map(({ id }) => 'notebook:' + id),
      ...shoppingRows.map(({ id }) => 'groceries:' + id),
    ])
  }

  async markRead(userId: string, id?: string): Promise<boolean> {
    const db = this.db.persistence.notification
    const result = await db.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    })
    return !id || result.count > 0 || (await db.count({ where: { id, userId } })) > 0
  }
}
