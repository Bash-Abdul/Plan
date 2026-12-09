import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import type { CalendarEvent, DateRange, EventInput } from './calendar.types.js'

function toEvent(
  row: Omit<CalendarEvent, 'startsAt' | 'endsAt'> & { startsAt: Date | null; endsAt: Date | null },
): CalendarEvent {
  const {
    id,
    seriesId,
    retired,
    title,
    description,
    category,
    allDay,
    startsOn,
    endsOn,
    startsAt,
    endsAt,
    timezone,
  } = row
  return {
    id,
    seriesId,
    retired,
    title,
    description,
    category,
    allDay,
    startsOn,
    endsOn,
    timezone,
    startsAt: startsAt?.toISOString() ?? null,
    endsAt: endsAt?.toISOString() ?? null,
  }
}

@Injectable()
export class CalendarRepository {
  constructor(private readonly db: Database) {}

  atomically<T>(operation: () => Promise<T>): Promise<T> {
    return this.db.transaction(operation)
  }

  async inRange(
    userId: string,
    { from, to }: DateRange,
    start: Date,
    end: Date,
  ): Promise<CalendarEvent[]> {
    const rows = await this.db.persistence.calendarEvent.findMany({
      where: {
        userId,
        retired: false,
        seriesId: null,
        OR: [
          { allDay: true, startsOn: { lt: to }, endsOn: { gt: from } },
          { allDay: false, startsAt: { lt: end }, endsAt: { gt: start } },
        ],
      },
      orderBy: [{ startsOn: 'asc' }, { startsAt: 'asc' }, { id: 'asc' }],
      take: 301,
    })
    return rows.map(toEvent)
  }

  async seriesCandidates(userId: string, from: string, to: string): Promise<CalendarEvent[]> {
    const rows = await this.db.persistence.calendarEvent.findMany({
      where: {
        userId,
        series: {
          versions: {
            some: {
              effectiveOn: { lt: to },
              startDate: { lt: to },
              AND: [
                { OR: [{ endsBefore: null }, { endsBefore: { gt: from } }] },
                { OR: [{ until: null }, { until: { gte: from } }] },
              ],
            },
          },
        },
      },
      take: 301,
      orderBy: { id: 'asc' },
    })
    return rows.map(toEvent)
  }

  async markRetired(userId: string, id: string): Promise<void> {
    await this.db.persistence.calendarEvent.update({
      where: { id, userId },
      data: { retired: true },
    })
  }

  async find(userId: string, id: string): Promise<CalendarEvent | null> {
    const row = await this.db.persistence.calendarEvent.findUnique({ where: { id, userId } })
    return row && toEvent(row)
  }

  async lock(userId: string, id: string): Promise<boolean> {
    const rows = await this.db.persistence.$queryRaw<{ id: string }[]>`
      SELECT id FROM "CalendarEvent" WHERE id = ${id}::uuid AND "userId" = ${userId} FOR UPDATE
    `
    return rows.length > 0
  }

  async create(userId: string, input: EventInput & { seriesId?: string }): Promise<CalendarEvent> {
    return toEvent(await this.db.persistence.calendarEvent.create({ data: { userId, ...input } }))
  }

  async replace(
    userId: string,
    id: string,
    input: EventInput & { seriesId?: string },
  ): Promise<CalendarEvent> {
    return toEvent(
      await this.db.persistence.calendarEvent.update({ where: { id, userId }, data: input }),
    )
  }

  async remove(userId: string, id: string): Promise<boolean> {
    return (await this.db.persistence.calendarEvent.deleteMany({ where: { id, userId } })).count > 0
  }
}
