import { AssistanceWakeupService } from '../assistance/assistance-wakeup.service.js'
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { DAY_MS, localDate, requireRange, requiredText, shiftDate } from '../planner/dates.js'
import { asInstant, localDateTime, requireTimezone, startOfDate } from '../planner/timezones.js'
import { planSeries } from '../recurrence/recurrence.js'
import { SeriesService } from '../recurrence/series.service.js'
import type {
  Occurrence,
  OccurrenceState,
  RepeatRule,
  SeriesPlan,
} from '../recurrence/recurrence.types.js'
import type { ScheduledTask } from '../tasks/task.types.js'
import { TasksService } from '../tasks/tasks.service.js'
import { UsersService } from '../users/users.service.js'
import type { WriteEvent } from './calendar.dto.js'
import { CalendarRepository } from './calendar.repository.js'
import type { CalendarEvent, DateRange, EventInput, EventView } from './calendar.types.js'

function eventInput(input: WriteEvent, defaultZone: string): EventInput {
  const fields = {
    title: requiredText(input.title),
    description: input.description?.trim() || null,
    category: input.category?.trim() || null,
  }
  if (input.allDay) {
    if (!input.startsOn || !input.endsOn || input.localStart || input.localEnd) {
      throw new BadRequestException('All-day events require start and exclusive end dates')
    }
    requireRange(input.startsOn, input.endsOn, 366)
    return {
      ...fields,
      allDay: true,
      startsOn: input.startsOn,
      endsOn: input.endsOn,
      startsAt: null,
      endsAt: null,
      timezone: null,
    }
  }
  if (!input.localStart || !input.localEnd || input.startsOn || input.endsOn) {
    throw new BadRequestException('Timed events require local start and end times')
  }
  const timezone = requireTimezone(input.timezone ?? defaultZone)
  const startsAt = asInstant(input.localStart, timezone)
  const endsAt = asInstant(input.localEnd, timezone)
  if (endsAt <= startsAt || endsAt.getTime() - startsAt.getTime() > 366 * 86_400_000) {
    throw new BadRequestException('The event end must be after the start and within one year')
  }
  return { ...fields, allDay: false, startsOn: null, endsOn: null, startsAt, endsAt, timezone }
}

function project(event: CalendarEvent, zone: string): EventView {
  if (event.allDay && event.startsOn && event.endsOn) {
    return {
      ...event,
      displayStart: event.startsOn,
      displayEnd: event.endsOn,
      localStart: null,
      localEnd: null,
    }
  }
  if (!event.startsAt || !event.endsAt || !event.timezone)
    throw new Error('Event timing invariant failed')
  return {
    ...event,
    displayStart: localDate(zone, new Date(event.startsAt)),
    displayEnd: shiftDate(localDate(zone, new Date(Date.parse(event.endsAt) - 1)), 1),
    localStart: localDateTime(event.startsAt, event.timezone),
    localEnd: localDateTime(event.endsAt, event.timezone),
  }
}

const MAX_REPEATING_DURATION_DAYS = 31

function eventPlan(event: EventInput, repeat: RepeatRule): SeriesPlan {
  if (event.allDay) {
    const allDayDays = (Date.parse(event.endsOn) - Date.parse(event.startsOn)) / DAY_MS
    if (allDayDays > MAX_REPEATING_DURATION_DAYS)
      throw new BadRequestException('A repeating event lasts at most 31 days')
    return planSeries(event.startsOn, repeat, { allDayDays })
  }
  const durationMins = (event.endsAt.getTime() - event.startsAt.getTime()) / 60_000
  if (durationMins > MAX_REPEATING_DURATION_DAYS * 1440)
    throw new BadRequestException('A repeating event lasts at most 31 days')
  const local = localDateTime(event.startsAt.toISOString(), event.timezone)
  return planSeries(local.slice(0, 10), repeat, {
    time: local.slice(11),
    timezone: event.timezone,
    durationMins,
  })
}

function applyOccurrence(event: CalendarEvent, occurrence: Occurrence): CalendarEvent {
  const { date, plan, state } = occurrence
  const identity = { occurrenceDate: date, occurrenceState: state }
  if (plan.allDayDays) {
    return {
      ...event,
      ...identity,
      allDay: true,
      startsOn: date,
      endsOn: shiftDate(date, plan.allDayDays),
      startsAt: null,
      endsAt: null,
      timezone: null,
    }
  }
  if (!plan.time || !plan.timezone || !plan.durationMins)
    throw new Error('Recurring event timing invariant failed')
  const start = asInstant(date + 'T' + plan.time, plan.timezone, false)
  return {
    ...event,
    ...identity,
    allDay: false,
    startsOn: null,
    endsOn: null,
    timezone: plan.timezone,
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + plan.durationMins * 60_000).toISOString(),
  }
}

@Injectable()
export class CalendarService {
  constructor(
    private readonly wakeup: AssistanceWakeupService,
    private readonly repository: CalendarRepository,
    private readonly users: UsersService,
    private readonly tasks: TasksService,
    private readonly series: SeriesService,
  ) {}

  async events(
    userId: string,
    range: DateRange,
    zone: string,
  ): Promise<{ events: EventView[]; truncated: boolean }> {
    requireRange(range.from, range.to)
    const earlier = shiftDate(range.from, -(MAX_REPEATING_DURATION_DAYS + 1))
    const [singles, repeating] = await Promise.all([
      this.repository.inRange(
        userId,
        range,
        startOfDate(range.from, zone),
        startOfDate(range.to, zone),
      ),
      this.repository.seriesCandidates(userId, earlier, shiftDate(range.to, 1)),
    ])
    const bySeries = new Map(
      repeating
        .slice(0, 300)
        .flatMap((row) => (row.seriesId ? [[row.seriesId, row] as const] : [])),
    )
    const occurrences = await this.series.occurrences(
      [...bySeries.keys()],
      earlier,
      shiftDate(range.to, 1),
    )
    const first = startOfDate(range.from, zone).toISOString()
    const last = startOfDate(range.to, zone).toISOString()
    const rows = [
      ...singles,
      ...occurrences.flatMap((occurrence) => {
        const event = bySeries.get(occurrence.seriesId)
        if (!event) return []
        const instance = applyOccurrence(event, occurrence)
        const overlaps = instance.allDay
          ? instance.startsOn !== null &&
            instance.endsOn !== null &&
            instance.startsOn < range.to &&
            instance.endsOn > range.from
          : instance.startsAt !== null &&
            instance.endsAt !== null &&
            instance.startsAt < last &&
            instance.endsAt > first
        return overlaps ? [instance] : []
      }),
    ]
      .map((event) => project(event, zone))
      .sort(
        (a, b) =>
          a.displayStart.localeCompare(b.displayStart) ||
          (a.startsAt ?? '').localeCompare(b.startsAt ?? '') ||
          a.id.localeCompare(b.id),
      )
    return { events: rows.slice(0, 300), truncated: rows.length > 300 || repeating.length > 300 }
  }

  async list(
    userId: string,
    range: DateRange,
  ): Promise<{
    events: EventView[]
    tasks: ScheduledTask[]
    truncated: boolean
  }> {
    requireRange(range.from, range.to)
    const { preferences, modules } = await this.workspace(userId)
    const [events, tasks] = await Promise.all([
      this.events(userId, range, preferences.timezone),
      modules.modules.some((module) => module.moduleId === 'tasks' && module.enabled)
        ? this.tasks.scheduled(userId, range.from, range.to)
        : Promise.resolve({ items: [], truncated: false }),
    ])
    return {
      events: events.events,
      tasks: tasks.items,
      truncated: events.truncated || tasks.truncated,
    }
  }

  private async workspace(userId: string): Promise<{
    preferences: Awaited<ReturnType<UsersService['getPreferences']>>
    modules: Awaited<ReturnType<UsersService['getModules']>>
  }> {
    const [preferences, modules] = await Promise.all([
      this.users.getPreferences(userId),
      this.users.getModules(userId),
    ])
    return { preferences, modules }
  }

  async get(userId: string, id: string): Promise<EventView> {
    const row = await this.repository.find(userId, id)
    if (!row) throw new NotFoundException('Event not found')
    const event = row.seriesId ? { ...row, repeat: await this.series.repeat(row.seriesId) } : row
    return project(event, (await this.users.getPreferences(userId)).timezone)
  }

  async create(userId: string, input: WriteEvent): Promise<EventView> {
    const { timezone } = await this.users.getPreferences(userId)
    const event = eventInput(input, timezone)
    return this.repository.atomically(async () => {
      const seriesId =
        input.repeat && input.repeat.frequency !== 'once'
          ? await this.series.create(userId, eventPlan(event, input.repeat))
          : undefined
      const created = await this.repository.create(userId, { ...event, seriesId })
      if (event.startsAt) await this.wakeup.changed(userId, 'calendar')
      return project(created, timezone)
    })
  }

  async replace(userId: string, id: string, input: WriteEvent): Promise<EventView> {
    const { timezone } = await this.users.getPreferences(userId)
    const event = eventInput(input, timezone)
    return this.repository.atomically(async () => {
      if (!(await this.repository.lock(userId, id))) throw new NotFoundException('Event not found')
      const previous = await this.get(userId, id)
      if (event.startsAt) await this.wakeup.changed(userId, 'calendar')
      if (previous.retired) throw new ConflictException('This series has ended')
      if (previous.seriesId) {
        const effectiveOn = shiftDate(localDate(previous.timezone ?? timezone), 1)
        await this.series.revise(
          previous.seriesId,
          effectiveOn,
          eventPlan(event, input.repeat ?? previous.repeat ?? { frequency: 'once' }),
        )
        return project(await this.repository.replace(userId, id, event), timezone)
      }
      const seriesId =
        input.repeat && input.repeat.frequency !== 'once'
          ? await this.series.create(userId, eventPlan(event, input.repeat))
          : undefined
      return project(await this.repository.replace(userId, id, { ...event, seriesId }), timezone)
    })
  }

  setOccurrence(userId: string, id: string, date: string, state: OccurrenceState): Promise<void> {
    return this.repository.atomically(async () => {
      if (!(await this.repository.lock(userId, id))) throw new NotFoundException('Event not found')
      const event = await this.get(userId, id)
      if (!event.seriesId) throw new NotFoundException('Occurrence not found')
      await this.series.changeState(event.seriesId, date, state)
    })
  }

  remove(userId: string, id: string): Promise<void> {
    return this.repository.atomically(async () => {
      if (!(await this.repository.lock(userId, id))) throw new NotFoundException('Event not found')
      const event = await this.get(userId, id)
      if (event.seriesId) {
        if (event.retired) return
        const timezone = event.timezone ?? (await this.users.getPreferences(userId)).timezone
        await this.series.retire(event.seriesId, shiftDate(localDate(timezone), 1))
        await this.repository.markRetired(userId, id)
      } else await this.repository.remove(userId, id)
    })
  }
}
