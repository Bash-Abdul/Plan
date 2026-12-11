import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { CalendarService } from '../calendar/calendar.service.js'
import { FitnessService } from '../fitness/fitness.service.js'
import { localDate, shiftDate } from '../planner/dates.js'
import { asInstant } from '../planner/timezones.js'
import { SeriesService } from '../recurrence/series.service.js'
import { RoutinesService } from '../routines/routines.service.js'
import { TasksService } from '../tasks/tasks.service.js'
import { UsersService } from '../users/users.service.js'
import type { ReminderDefinition, ReminderPlan, ReminderTarget } from './reminder.types.js'

interface SourceSlot {
  date: string
  startsAt: Date | null
  open: boolean
}

export const REMINDER_GRACE_MS = 5 * 60_000
const REMINDER_HORIZON_DAYS = 30

function slot(date: string | null, time: string | null, zone: string, open: boolean): SourceSlot {
  return {
    date: date ?? '',
    startsAt: date ? asInstant(date + 'T' + (time ?? '09:00'), zone, false) : null,
    open,
  }
}

@Injectable()
export class ReminderSourceService {
  constructor(
    private readonly tasks: TasksService,
    private readonly calendar: CalendarService,
    private readonly rules: RoutinesService,
    private readonly series: SeriesService,
    private readonly users: UsersService,
    private readonly fitness: FitnessService,
  ) {}

  private async read(
    definition: ReminderDefinition,
    zone: string,
    from: string,
    to: string,
  ): Promise<{
    target: ReminderTarget
    repeating: boolean
    slots: SourceSlot[]
  }> {
    const { userId, source, sourceId } = definition
    if (source === 'rule') {
      const rule = await this.rules.get(userId, sourceId)
      if (rule.kind === 'commitment')
        throw new BadRequestException('Choose a scheduled habit or routine')
      const result = await this.rules.occurrences(userId, [rule.kind], from, to, sourceId)
      return {
        target: {
          title: rule.title,
          module: rule.kind === 'habit' ? 'rules' : 'self-care',
          sourceDate: '',
        },
        repeating: true,
        slots: (rule.retired ? [] : result.items).map((item) =>
          slot(item.date, item.time, zone, item.state === 'open'),
        ),
      }
    }
    if (source === 'task') {
      const task = await this.tasks.get(userId, sourceId)
      const date = task.scheduledDate ?? task.deadline
      const target = { title: task.title, module: 'tasks' as const, sourceDate: date ?? '' }
      if (!task.seriesId) {
        return {
          target,
          repeating: false,
          slots: [slot(date, task.scheduledTime, zone, !task.completedAt)],
        }
      }
      const items = task.retired ? [] : await this.series.occurrences([task.seriesId], from, to)
      return {
        target,
        repeating: true,
        slots: items.map((item) => slot(item.date, item.plan.time, zone, item.state === 'open')),
      }
    }
    if (source === 'workout') {
      const workout = await this.fitness.plan(userId, sourceId)
      return {
        target: { title: workout.title, module: 'fitness', sourceDate: workout.date },
        repeating: false,
        slots: [slot(workout.date, workout.time, zone, !workout.logged)],
      }
    }
    const event = await this.calendar.get(userId, sourceId)
    const target = {
      title: event.title,
      module: 'calendar' as const,
      sourceDate: event.displayStart,
    }
    if (!event.seriesId) {
      const start = event.startsAt
        ? new Date(event.startsAt)
        : slot(event.startsOn, null, zone, true).startsAt
      return {
        target,
        repeating: false,
        slots: [{ date: event.displayStart, startsAt: start, open: true }],
      }
    }
    const items = event.retired ? [] : await this.series.occurrences([event.seriesId], from, to)
    return {
      target,
      repeating: true,
      slots: items.map((item) =>
        slot(item.date, item.plan.time, item.plan.timezone ?? zone, item.state === 'open'),
      ),
    }
  }

  async validate(definition: ReminderDefinition, now: Date): Promise<void> {
    const { timezone } = await this.users.getPreferences(definition.userId)
    const day = definition.occurrenceDate ?? localDate(timezone, now)
    const { repeating, slots } = await this.read(definition, timezone, day, shiftDate(day, 1))
    if (definition.explicitAt && repeating && !definition.occurrenceDate)
      throw new BadRequestException('Choose the occurrence date for an explicit reminder')
    if (
      definition.occurrenceDate &&
      (!repeating || !slots.some((item) => item.date === definition.occurrenceDate))
    )
      throw new BadRequestException('The selected occurrence is unavailable')
    if (!definition.explicitAt && !repeating && !slots.some((item) => item.startsAt))
      throw new BadRequestException('Schedule the activity or choose an explicit reminder time')
  }

  async plans(definition: ReminderDefinition, now: Date): Promise<ReminderPlan[]> {
    if (definition.retired) return []
    const { timezone } = await this.users.getPreferences(definition.userId)
    const today = localDate(timezone, now)
    const from = definition.occurrenceDate ?? shiftDate(today, -2)
    const to = definition.occurrenceDate
      ? shiftDate(from, 1)
      : shiftDate(today, REMINDER_HORIZON_DAYS + 8)
    const horizon = now.getTime() + REMINDER_HORIZON_DAYS * 86_400_000
    try {
      const { target, repeating, slots } = await this.read(definition, timezone, from, to)
      const visibility = await this.users.moduleVisibility(definition.userId, target.module)
      if (!visibility.enabled) return []
      return slots
        .flatMap((item) => {
          if (!item.open || (definition.occurrenceDate && definition.occurrenceDate !== item.date))
            return []
          const dueAt =
            definition.explicitAt ??
            (item.startsAt &&
              new Date(item.startsAt.getTime() - (definition.offsetMinutes ?? 0) * 60_000))
          if (
            !dueAt ||
            dueAt.getTime() < now.getTime() - REMINDER_GRACE_MS ||
            dueAt.getTime() > horizon
          )
            return []
          if (visibility.visibilityChangedAt && dueAt < visibility.visibilityChangedAt) return []
          if (definition.explicitAt && item.startsAt && definition.explicitAt > item.startsAt)
            return []
          return [
            {
              ...target,
              sourceDate:
                target.module === 'calendar' && item.startsAt
                  ? localDate(timezone, item.startsAt)
                  : item.date,
              occurrenceDate: repeating ? item.date : '',
              dueAt,
            },
          ]
        })
        .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime())
    } catch (error) {
      if (error instanceof NotFoundException) return []
      throw error
    }
  }
}
