import { Injectable } from '@nestjs/common'
import { CalendarService } from '../calendar/calendar.service.js'
import type { EventView } from '../calendar/calendar.types.js'
import { localDate, requireDate, shiftDate } from '../planner/dates.js'
import { RoutinesService } from '../routines/routines.service.js'
import type { RuleKind, RuleOccurrence } from '../routines/routines.types.js'
import { TasksService } from '../tasks/tasks.service.js'
import type { TaskView } from '../tasks/task.types.js'
import { UsersService } from '../users/users.service.js'

type DashboardModule = 'tasks' | 'calendar' | 'rules' | 'self-care'
interface Progress {
  completed: number
  total: number
}

export interface TodayView {
  date: string
  enabled: DashboardModule[]
  tasks: TaskView[]
  backlog: TaskView[]
  events: EventView[]
  upcoming: EventView[]
  routines: RuleOccurrence[]
  habits: RuleOccurrence[]
  progress: Partial<Record<DashboardModule, Progress>>
  truncated: boolean
}

const DASHBOARD_MODULES: DashboardModule[] = ['tasks', 'calendar', 'rules', 'self-care']
const TASK_LIMIT = 100
const BACKLOG_LIMIT = 100
const UPCOMING_DAYS = 7

function count<T>(items: T[], done: (item: T) => boolean): Progress {
  return { completed: items.filter(done).length, total: items.length }
}

@Injectable()
export class TodayService {
  constructor(
    private readonly users: UsersService,
    private readonly tasks: TasksService,
    private readonly calendar: CalendarService,
    private readonly rules: RoutinesService,
  ) {}

  async get(userId: string, requested?: string): Promise<TodayView> {
    const [{ timezone }, workspace] = await Promise.all([
      this.users.getPreferences(userId),
      this.users.getModules(userId),
    ])
    const today = localDate(timezone)
    const date = requested ? requireDate(requested) : today
    const next = shiftDate(date, 1)
    const enabled = DASHBOARD_MODULES.filter((id) =>
      workspace.modules.some((setting) => setting.moduleId === id && setting.enabled),
    )
    const kinds: RuleKind[] = []
    if (enabled.includes('rules')) kinds.push('habit')
    if (enabled.includes('self-care')) kinds.push('routine')
    const showTasks = enabled.includes('tasks')
    const [taskPage, lateTasks, calendar, care] = await Promise.all([
      showTasks
        ? this.tasks.list(userId, { from: date, to: next, offset: 0, limit: TASK_LIMIT })
        : null,
      showTasks && date === today
        ? this.tasks.unfinishedBefore(userId, today, BACKLOG_LIMIT)
        : null,
      enabled.includes('calendar')
        ? this.calendar.events(userId, { from: date, to: shiftDate(next, UPCOMING_DAYS) }, timezone)
        : null,
      this.rules.occurrences(userId, kinds, date, next),
    ])

    const tasks = (taskPage?.items ?? []).filter((task) => task.occurrenceState !== 'skipped')
    const displayed = new Set(tasks.map((task) => task.id))
    const backlog = (lateTasks?.items ?? []).filter((task) => !displayed.has(task.id))
    const events = (calendar?.events ?? []).filter(
      (event) => event.displayStart < next && event.occurrenceState !== 'skipped',
    )
    const upcoming = (calendar?.events ?? []).filter(
      (event) => event.displayStart >= next && event.occurrenceState !== 'skipped',
    )
    const routines = care.items.filter(
      (item) => item.kind === 'routine' && item.state !== 'skipped',
    )
    const habits = care.items.filter((item) => item.kind === 'habit' && item.state !== 'skipped')
    const progress: TodayView['progress'] = {}
    if (showTasks) progress.tasks = count(tasks, (task) => Boolean(task.completedAt))
    if (enabled.includes('rules'))
      progress.rules = count(habits, (habit) => habit.state === 'completed')
    if (enabled.includes('self-care')) {
      progress['self-care'] = count(routines, (routine) => routine.state === 'completed')
    }
    if (calendar) {
      progress.calendar = count(
        events.filter((event) => event.occurrenceState !== undefined),
        (event) => event.occurrenceState === 'completed',
      )
    }
    return {
      date,
      enabled,
      tasks,
      backlog,
      events,
      upcoming,
      habits,
      routines,
      progress,
      truncated: Boolean(
        taskPage?.nextOffset ||
        taskPage?.truncated ||
        lateTasks?.truncated ||
        calendar?.truncated ||
        care.truncated,
      ),
    }
  }
}
