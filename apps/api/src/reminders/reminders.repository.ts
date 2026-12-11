import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import type {
  ReminderDefinition,
  ReminderPlan,
  ReminderSettings,
  ReminderSource,
} from './reminder.types.js'

export interface PendingReminderDelivery {
  id: string
  dueAt: Date
  occurrenceDate: string
  state: 'pending' | 'handled' | 'cancelled'
  reminder: ReminderDefinition
}

@Injectable()
export class RemindersRepository {
  constructor(private readonly db: Database) {}

  atomically<T>(operation: () => Promise<T>): Promise<T> {
    return this.db.transaction(operation)
  }

  list(userId: string, source: ReminderSource, sourceId: string): Promise<ReminderDefinition[]> {
    return this.db.persistence.reminder.findMany({
      where: { userId, source, sourceId, retired: false },
      orderBy: { id: 'asc' },
      take: 5,
    })
  }

  find(id: string, userId?: string): Promise<ReminderDefinition | null> {
    return this.db.persistence.reminder.findUnique({ where: { id, userId, retired: false } })
  }

  async lock(id: string, userId?: string): Promise<boolean> {
    const rows =
      userId === undefined
        ? await this.db.persistence.$queryRaw<{ id: string }[]>`
          SELECT id FROM "Reminder" WHERE id = ${id}::uuid FOR UPDATE
        `
        : await this.db.persistence.$queryRaw<{ id: string }[]>`
          SELECT id FROM "Reminder" WHERE id = ${id}::uuid AND "userId" = ${userId} FOR UPDATE
        `
    return rows.length > 0
  }

  async lockAccount(userId: string): Promise<void> {
    await this.db.persistence.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`
  }

  create(userId: string, settings: ReminderSettings): Promise<ReminderDefinition> {
    return this.db.persistence.reminder.create({ data: { ...settings, userId } })
  }

  update(id: string, settings: ReminderSettings): Promise<ReminderDefinition> {
    return this.db.persistence.reminder.update({ where: { id }, data: settings })
  }

  async retire(id: string): Promise<void> {
    await this.db.persistence.reminder.update({ where: { id }, data: { retired: true } })
  }

  async scanIds(now: Date): Promise<string[]> {
    const due = await this.db.persistence.reminder.findMany({
      where: { retired: false, scanAt: { lte: now } },
      orderBy: [{ scanAt: 'asc' }, { id: 'asc' }],
      take: 200,
      select: { id: true },
    })
    return due.map(({ id }) => id)
  }

  async scanned(id: string, scanAt: Date): Promise<void> {
    await this.db.persistence.reminder.update({ where: { id }, data: { scanAt } })
  }

  async deliveredDates(reminderId: string, from: Date): Promise<Set<string>> {
    const rows = await this.db.persistence.reminderDelivery.findMany({
      where: { reminderId, dueAt: { gte: from }, state: 'handled' },
      select: { occurrenceDate: true },
    })
    return new Set(rows.map((row) => row.occurrenceDate))
  }

  async dispatch(
    reminderId: string,
    plan: ReminderPlan,
  ): Promise<{ id: string; state: PendingReminderDelivery['state'] }> {
    const key = { reminderId, dueAt: plan.dueAt, occurrenceDate: plan.occurrenceDate }
    return this.db.persistence.reminderDelivery.upsert({
      where: { reminderId_dueAt_occurrenceDate: key },
      create: key,
      update: {},
      select: { id: true, state: true },
    })
  }

  delivery(id: string): Promise<PendingReminderDelivery | null> {
    return this.db.persistence.reminderDelivery.findUnique({
      where: { id },
      include: { reminder: true },
    })
  }

  async setDeliveryState(id: string, state: PendingReminderDelivery['state']): Promise<void> {
    await this.db.persistence.reminderDelivery.update({ where: { id }, data: { state } })
  }
}
