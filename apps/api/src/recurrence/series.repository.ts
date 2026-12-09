import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import type { OccurrenceState, SeriesPlan, SeriesVersion } from './recurrence.types.js'

export interface SavedState {
  seriesId: string
  date: string
  status: Exclude<OccurrenceState, 'open'>
  changedAt: Date
}

@Injectable()
export class SeriesRepository {
  constructor(private readonly db: Database) {}

  async create(userId: string, plan: SeriesPlan, effectiveOn: string): Promise<string> {
    return (
      await this.db.persistence.plannerSeries.create({
        data: { userId, versions: { create: { ...plan, effectiveOn } } },
        select: { id: true },
      })
    ).id
  }

  latest(seriesId: string): Promise<SeriesVersion | null> {
    return this.db.persistence.seriesVersion.findFirst({
      where: { seriesId },
      orderBy: { effectiveOn: 'desc' },
    })
  }

  versions(ids: string[], from: string, to: string): Promise<SeriesVersion[]> {
    return this.db.persistence.seriesVersion.findMany({
      where: {
        seriesId: { in: ids },
        effectiveOn: { lt: to },
        startDate: { lt: to },
        AND: [
          { OR: [{ endsBefore: null }, { endsBefore: { gt: from } }] },
          { OR: [{ until: null }, { until: { gte: from } }] },
        ],
      },
      orderBy: [{ seriesId: 'asc' }, { effectiveOn: 'asc' }],
    })
  }

  states(ids: string[], from: string, to: string): Promise<SavedState[]> {
    return this.db.persistence.seriesState.findMany({
      where: { seriesId: { in: ids }, date: { gte: from, lt: to } },
    })
  }

  async closeVersions(seriesId: string, effectiveOn: string): Promise<void> {
    // Superseded future versions were never active and carry no dated history.
    await this.db.persistence.seriesVersion.deleteMany({
      where: { seriesId, effectiveOn: { gte: effectiveOn } },
    })
    await this.db.persistence.seriesVersion.updateMany({
      where: {
        seriesId,
        effectiveOn: { lt: effectiveOn },
        OR: [{ endsBefore: null }, { endsBefore: { gt: effectiveOn } }],
      },
      data: { endsBefore: effectiveOn },
    })
  }

  async addVersion(seriesId: string, effectiveOn: string, plan: SeriesPlan): Promise<void> {
    await this.db.persistence.seriesVersion.create({ data: { seriesId, effectiveOn, ...plan } })
  }

  async setState(
    seriesId: string,
    date: string,
    state: OccurrenceState,
    changedAt = new Date(),
  ): Promise<void> {
    const client = this.db.persistence.seriesState
    if (state === 'open') {
      await client.deleteMany({ where: { seriesId, date } })
      return
    }
    await client.upsert({
      where: { seriesId_date: { seriesId, date } },
      create: { seriesId, date, status: state, changedAt },
      update: { status: state, changedAt },
    })
  }
}
