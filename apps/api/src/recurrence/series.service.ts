import { Injectable, NotFoundException } from '@nestjs/common'
import { requireDate, requireRange, shiftDate } from '../planner/dates.js'
import { happensOn, repeatRule } from './recurrence.js'
import { SeriesRepository } from './series.repository.js'
import type {
  Occurrence,
  OccurrenceState,
  RepeatRule,
  SeriesPlan,
  SeriesVersion,
} from './recurrence.types.js'

@Injectable()
export class SeriesService {
  constructor(private readonly repository: SeriesRepository) {}

  create(userId: string, plan: SeriesPlan): Promise<string> {
    return this.repository.create(userId, plan, plan.startDate)
  }

  async repeat(seriesId: string): Promise<RepeatRule | null> {
    return repeatRule(await this.repository.latest(seriesId))
  }

  async revise(seriesId: string, effectiveOn: string, plan: SeriesPlan): Promise<void> {
    const current = await this.repository.latest(seriesId)
    if (
      current &&
      current.endsBefore === null &&
      current.frequency === plan.frequency &&
      current.startDate === plan.startDate &&
      current.until === plan.until &&
      current.weekdays.join(',') === plan.weekdays.join(',') &&
      current.time === plan.time &&
      current.timezone === plan.timezone &&
      current.durationMins === plan.durationMins &&
      current.allDayDays === plan.allDayDays &&
      current.deadlineOffset === plan.deadlineOffset
    )
      return
    await this.repository.closeVersions(seriesId, effectiveOn)
    await this.repository.addVersion(seriesId, effectiveOn, plan)
  }

  retire(seriesId: string, effectiveOn: string): Promise<void> {
    return this.repository.closeVersions(seriesId, effectiveOn)
  }

  async occurrences(ids: string[], from: string, to: string): Promise<Occurrence[]> {
    requireRange(from, to, 126)
    if (!ids.length) return []
    const [versions, states] = await Promise.all([
      this.repository.versions(ids, from, to),
      this.repository.states(ids, from, to),
    ])
    const stateIndex = new Map(states.map((row) => [row.seriesId + ':' + row.date, row]))
    const output: Occurrence[] = []
    for (const version of versions) {
      const first = [version.startDate, version.effectiveOn, from].sort()[2]
      const end = version.endsBefore && version.endsBefore < to ? version.endsBefore : to
      for (let date = first; date < end; date = shiftDate(date, 1)) {
        if (!happensOn(version, date)) continue
        const { seriesId } = version
        const saved = stateIndex.get(seriesId + ':' + date)
        output.push({
          seriesId,
          date,
          state: saved?.status ?? 'open',
          completedAt: saved?.status === 'completed' ? saved.changedAt.toISOString() : null,
          plan: version,
        })
      }
    }
    return output
  }

  async requireOccurrence(seriesId: string, date: string): Promise<Occurrence> {
    requireDate(date)
    const [occurrence] = await this.occurrences([seriesId], date, shiftDate(date, 1))
    if (!occurrence) throw new NotFoundException('Occurrence not found')
    return occurrence
  }

  async changeState(seriesId: string, date: string, state: OccurrenceState): Promise<Occurrence> {
    const occurrence = await this.requireOccurrence(seriesId, date)
    if (occurrence.state === state) return occurrence
    await this.repository.setState(seriesId, date, state)
    return this.requireOccurrence(seriesId, date)
  }

  async preserveCompletion(seriesId: string, date: string, completedAt: Date): Promise<void> {
    await this.repository.setState(seriesId, date, 'completed', completedAt)
  }

  latestPlan(seriesId: string): Promise<SeriesVersion | null> {
    return this.repository.latest(seriesId)
  }
}
