import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'

@Injectable()
export class AssistanceScanRepository {
  constructor(private readonly db: Database) {}

  atomically<T>(operation: () => Promise<T>): Promise<T> {
    return this.db.transaction(operation)
  }

  due(now: Date): Promise<{ userId: string }[]> {
    return this.db.persistence.$queryRaw<{ userId: string }[]>`
      SELECT "userId" FROM "AssistancePreference"
      WHERE enabled AND "scanAt" <= ${now}
      ORDER BY "scanAt", "userId"
      LIMIT 60
      FOR UPDATE SKIP LOCKED
    `
  }

  async defer(userId: string, scanAt: Date): Promise<void> {
    await this.db.persistence.assistancePreference.updateMany({
      where: { userId, enabled: true },
      data: { scanAt },
    })
  }

  async lockEnabled(userId: string): Promise<boolean> {
    const rows = await this.db.persistence.$queryRaw<{ userId: string }[]>`
      SELECT "userId" FROM "AssistancePreference" WHERE "userId" = ${userId} AND enabled FOR UPDATE
    `
    return rows.length > 0
  }

  async sentKeys(userId: string, keys: string[]): Promise<Set<string>> {
    if (!keys.length) return new Set()
    const rows = await this.db.persistence.notification.findMany({
      where: { userId, automaticKey: { in: keys } },
      select: { automaticKey: true },
    })
    return new Set(rows.flatMap(({ automaticKey }) => (automaticKey ? [automaticKey] : [])))
  }

  overlappingManual(
    userId: string,
    ids: string[],
    from: Date,
    to: Date,
  ): Promise<
    {
      occurrenceDate: string
      dueAt: Date
      reminder: { sourceId: string; inApp: boolean; email: boolean }
    }[]
  > {
    if (!ids.length) return Promise.resolve([])
    return this.db.persistence.reminderDelivery.findMany({
      where: {
        reminder: { userId, sourceId: { in: ids }, retired: false },
        dueAt: { gte: from, lte: to },
        state: { in: ['pending', 'handled'] },
      },
      select: {
        occurrenceDate: true,
        dueAt: true,
        reminder: { select: { sourceId: true, inApp: true, email: true } },
      },
    })
  }
}
