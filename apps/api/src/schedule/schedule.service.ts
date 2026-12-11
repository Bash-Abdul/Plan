import { Injectable } from '@nestjs/common'
import { CalendarService } from '../calendar/calendar.service.js'
import type { DateRange } from '../calendar/calendar.types.js'
import { FitnessService } from '../fitness/fitness.service.js'
import { GroceryService } from '../groceries/grocery.service.js'
import { MoneyService } from '../money/money.service.js'
import { NotebookService } from '../notebook/notebook.service.js'
import { requireRange, shiftDate } from '../planner/dates.js'
import { asInstant, localDateTime } from '../planner/timezones.js'
import { RoutinesService } from '../routines/routines.service.js'
import type { RuleKind } from '../routines/routines.types.js'
import { TasksService } from '../tasks/tasks.service.js'
import type { TaskView } from '../tasks/task.types.js'
import { UsersService } from '../users/users.service.js'
import type { ModuleIdentifier } from '../users/workspace.types.js'
import type { ScheduledActivity, ScheduleView } from './schedule.types.js'

type ActivityInput = Pick<ScheduledActivity, 'domain' | 'sourceId' | 'kind' | 'title' | 'date'> &
  Partial<Omit<ScheduledActivity, 'key' | 'domain' | 'sourceId' | 'kind' | 'title' | 'date'>>

function activity(input: ActivityInput, zone: string): ScheduledActivity {
  const { domain, sourceId, date, kind, occurrenceDate = null, time = null } = input
  const params = new URLSearchParams({ date: occurrenceDate ?? date, record: sourceId })
  if (domain === 'calendar') params.set('view', 'day')
  const startsAt = time ? asInstant(date + 'T' + time, zone, false).toISOString() : null
  return {
    key: [domain, sourceId, occurrenceDate ?? date, kind].join(':'),
    endDate: shiftDate(date, 1),
    startsAt,
    endsAt: null,
    state: 'open',
    href: '/' + domain + '?' + params,
    actions: ['open'],
    ...input,
    time,
    occurrenceDate,
  }
}

function taskActivities(
  task: TaskView,
  { from, to }: DateRange,
  zone: string,
): ScheduledActivity[] {
  if (task.occurrenceState === 'skipped') return []
  const actions: ScheduledActivity['actions'] = ['open', 'toggle-task']
  const shared = {
    domain: 'tasks' as const,
    sourceId: task.id,
    title: task.title,
    state: task.completedAt ? ('completed' as const) : ('open' as const),
    occurrenceDate: task.occurrenceDate,
    actions,
  }
  const result: ScheduledActivity[] = []
  if (task.scheduledDate && task.scheduledDate >= from && task.scheduledDate < to) {
    result.push(
      activity(
        {
          ...shared,
          date: task.scheduledDate,
          time: task.scheduledTime,
          kind: 'task',
          ...(task.deadline === task.scheduledDate && { deadline: task.deadline }),
        },
        zone,
      ),
    )
  }
  if (
    task.deadline &&
    !task.occurrenceDate &&
    task.deadline !== task.scheduledDate &&
    task.deadline >= from &&
    task.deadline < to
  ) {
    result.push(
      activity({ ...shared, date: task.deadline, deadline: task.deadline, kind: 'deadline' }, zone),
    )
  }
  return result
}

const MAX_ITEMS = 1200

@Injectable()
export class ScheduleService {
  constructor(
    private readonly users: UsersService,
    private readonly calendar: CalendarService,
    private readonly tasks: TasksService,
    private readonly rules: RoutinesService,
    private readonly fitness: FitnessService,
    private readonly groceries: GroceryService,
    private readonly money: MoneyService,
    private readonly notebook: NotebookService,
  ) {}

  async list(
    userId: string,
    range: DateRange,
    include?: readonly ModuleIdentifier[],
  ): Promise<ScheduleView> {
    const { from, to } = range
    requireRange(from, to)
    const [{ timezone }, workspace] = await Promise.all([
      this.users.getPreferences(userId),
      this.users.getModules(userId),
    ])
    const domains = workspace.modules
      .filter(({ enabled, moduleId }) => enabled && (!include || include.includes(moduleId)))
      .map(({ moduleId }) => moduleId)
    const enabled = (id: ModuleIdentifier) => domains.includes(id)
    const kinds: RuleKind[] = []
    if (enabled('rules')) kinds.push('habit', 'commitment')
    if (enabled('self-care')) kinds.push('routine', 'activity')
    const [events, tasks, deadlines, rules, workouts, groceries, bills, reviews] =
      await Promise.all([
        enabled('calendar') ? this.calendar.events(userId, range, timezone) : null,
        enabled('tasks') ? this.tasks.list(userId, { from, to, offset: 0, limit: 300 }) : null,
        enabled('tasks') ? this.tasks.recurringDeadlines(userId, from, to) : null,
        this.rules.occurrences(userId, kinds, from, to),
        enabled('fitness') ? this.fitness.scheduled(userId, from, to) : null,
        enabled('groceries') ? this.groceries.schedule(userId, from, to) : null,
        enabled('money') ? this.money.commitments(userId, from, to) : null,
        enabled('notebook') ? this.notebook.reviews(userId, from, to) : null,
      ])
    const items = [
      ...(events?.events ?? [])
        .filter(({ occurrenceState }) => occurrenceState !== 'skipped')
        .map((event) =>
          activity(
            {
              domain: 'calendar',
              sourceId: event.id,
              occurrenceDate: event.occurrenceDate,
              kind: 'event',
              title: event.title,
              date: event.displayStart,
              endDate: event.displayEnd,
              time: event.startsAt ? localDateTime(event.startsAt, timezone).slice(11) : null,
              startsAt: event.startsAt,
              endsAt: event.endsAt,
              state: event.occurrenceState === 'completed' ? 'completed' : 'open',
              href:
                '/calendar?' +
                new URLSearchParams({
                  view: 'day',
                  date: event.displayStart < from ? from : event.displayStart,
                  record: event.id,
                }),
            },
            timezone,
          ),
        ),
      ...(tasks?.items ?? []).flatMap((task) => taskActivities(task, range, timezone)),
      ...(deadlines?.items ?? []).map(({ id, title, date, occurrenceDate, completed }) =>
        activity(
          {
            domain: 'tasks',
            kind: 'deadline',
            title,
            sourceId: id,
            date,
            deadline: date,
            occurrenceDate,
            state: completed ? 'completed' : 'open',
            actions: ['open', 'toggle-task'],
          },
          timezone,
        ),
      ),

      ...rules.items
        .filter(({ state }) => state !== 'skipped')
        .map((rule) =>
          activity(
            {
              domain: rule.kind === 'habit' || rule.kind === 'commitment' ? 'rules' : 'self-care',
              date: rule.date,
              occurrenceDate: rule.date,
              kind: rule.kind,
              sourceId: rule.id,
              title: rule.title,
              time: rule.time,
              state: rule.state === 'completed' ? 'completed' : 'open',
              ...(rule.kind === 'routine' && {
                progress: {
                  completed: rule.steps.filter(({ completed }) => completed).length,
                  total: rule.steps.length,
                },
              }),
            },
            timezone,
          ),
        ),
      ...(workouts?.items ?? []).map((plan) => {
        const startsAt = plan.time ? asInstant(plan.date + 'T' + plan.time, timezone, false) : null
        return activity(
          {
            domain: 'fitness',
            kind: 'workout',
            date: plan.date,
            title: plan.title,
            sourceId: plan.id,
            time: plan.time,
            state: plan.logged ? 'completed' : 'open',
            ...(startsAt && {
              startsAt: startsAt.toISOString(),
              endsAt: new Date(startsAt.getTime() + plan.duration * 60_000).toISOString(),
            }),
          },
          timezone,
        )
      }),
      ...(groceries?.lists ?? []).flatMap((list) =>
        list.scheduledDate
          ? [
              activity(
                {
                  domain: 'groceries',
                  kind: 'shopping',
                  date: list.scheduledDate,
                  sourceId: list.id,
                  title: list.title,
                  href:
                    '/groceries?' +
                    new URLSearchParams({ date: list.scheduledDate, list: list.id }),
                  state: list.total > 0 && list.total === list.purchased ? 'completed' : 'open',
                  progress: { completed: list.purchased, total: list.total },
                },
                timezone,
              ),
            ]
          : [],
      ),
      ...(groceries?.meals ?? []).flatMap((meal) =>
        meal.date
          ? [
              activity(
                {
                  domain: 'groceries',
                  kind: 'meal',
                  date: meal.date,
                  title: meal.title,
                  sourceId: meal.id,
                  href: '/groceries?date=' + meal.date,
                },
                timezone,
              ),
            ]
          : [],
      ),
      ...(bills?.items ?? []).map((bill) =>
        activity(
          {
            domain: 'money',
            kind: 'bill',
            date: bill.date,
            occurrenceDate: bill.date,
            title: bill.title,
            sourceId: bill.id,
            state: bill.paid ? 'paid' : 'expected',
            payment: {
              amountMinor: bill.amountMinor,
              currency: bill.currency,
              automatic: bill.automaticPayment,
            },
            href:
              '/money?' +
              new URLSearchParams({ date: bill.date, ...(bill.editable && { record: bill.id }) }),
          },
          timezone,
        ),
      ),
      ...(reviews?.items ?? []).flatMap((review) =>
        review.reviewDate
          ? [
              activity(
                {
                  domain: 'notebook',
                  kind: 'review',
                  date: review.reviewDate,
                  title: review.title,
                  sourceId: review.id,
                  state: review.reviewedAt ? 'completed' : 'open',
                  href:
                    '/notebook?' +
                    new URLSearchParams({ book: review.notebookId, page: review.id }),
                },
                timezone,
              ),
            ]
          : [],
      ),
    ]
    items.sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        (a.time ?? '99').localeCompare(b.time ?? '99') ||
        a.key.localeCompare(b.key),
    )
    const truncated = Boolean(
      events?.truncated ||
      tasks?.truncated ||
      tasks?.nextOffset ||
      deadlines?.truncated ||
      rules.truncated ||
      workouts?.truncated ||
      groceries?.truncated ||
      bills?.truncated ||
      reviews?.truncated ||
      items.length > MAX_ITEMS,
    )
    return { items: items.slice(0, MAX_ITEMS), domains, truncated }
  }
}
