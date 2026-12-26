import { useEffect, useState } from 'react'
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Droplet,
  Dumbbell,
  HeartPulse,
  MoreHorizontal,
  Plus,
  RefreshCw,
} from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { asDate, shift } from '../../shared/planner/model'
import { usePlannerDate } from '../../shared/planner/planner-date'
import { Bar, Card, Empty, Toggle } from '../../shared/ui/planner-ui'
import type { ScheduleKind, SchedulePage } from '../calendar/schedule-api'
import { activityLabels, scheduledTaskToggle } from '../calendar/schedule-api'
import { activityIcons } from '../calendar/activity-icon'
import type { CalendarEvent } from '../calendar/calendar-api'
import { holidaysInRange, readHolidayRegion } from '../calendar/calendar-holidays'
import { calendarDayHref, calendarList } from '../calendar/calendar-list'
import type { WorkoutPlan } from '../fitness/fitness-api'
import type { Meal } from '../groceries/grocery-api'
import type { CheckIn } from '../self-care/check-ins'
import { CheckInTrackers } from '../self-care/check-ins'
import type { RuleOccurrence } from '../rules/rule-api'
import { RuleOccurrenceContent, RuleOccurrenceSteps } from '../rules/rule-occurrence'
import { taskToggle } from '../tasks/task-api'
import type { Task, TaskPage } from '../tasks/task-api'
import { EventEditor } from '../calendar/event-editor'
import { formatMoney } from '../money/money-api'
import { TodayHeader, TodayBriefing } from './today-header'
import { TaskEditor } from '../tasks/task-editor'
import { useModules } from '../workspace/workspace-api'
import { useWorkspace } from '../workspace/workspace-context'
import { AssistanceIntroduction } from '../assistance/assistance-introduction'
import { TodayInsights } from './today-insights'
import './today.css'

const sections = {
  tasks: { title: 'Tasks', color: 'amber' },
  calendar: { title: 'Calendar', color: 'sky' },
  fitness: { title: 'Fitness', color: 'sage' },
  'self-care': { title: 'Self-care', color: 'blush' },
  rules: { title: 'Habits', color: 'sage' },
} as const

type Section = keyof typeof sections
interface Progress {
  completed: number
  total: number
}

interface Dashboard {
  date: string
  enabled: (Section | 'groceries')[]
  tasks: Task[]
  backlog: Task[]
  events: CalendarEvent[]
  upcoming: CalendarEvent[]
  routines: RuleOccurrence[]
  habits: RuleOccurrence[]
  workouts: WorkoutPlan[]
  meals: Meal[]
  checkIn: CheckIn | null
  progress: Partial<Record<Section, Progress>>
  truncated: boolean
  progressComplete: boolean
}

interface ScheduleRow {
  key: string
  title: string
  time: string | null
  kind: ScheduleKind
  metadata: string
  done?: boolean
  busy?: boolean
  href?: string
  toggle?: () => void
  edit?: () => void
  routine?: RuleOccurrence
}

type Draft = { id?: string; occurrenceDate?: string }

const percent = ({ completed, total }: Progress) =>
  total ? Math.round((100 * completed) / total) : 0
const noProgress: Progress = { completed: 0, total: 0 }
function elapsedMinutes(start: string | null, end: string | null): string | undefined {
  if (!start || !end) return undefined
  const minutes = Math.round((Date.parse(end) - Date.parse(start)) / 60_000)
  if (minutes < 1) return undefined
  const hours = Math.floor(minutes / 60)
  return [hours ? hours + 'h' : '', minutes % 60 ? (minutes % 60) + ' min' : '']
    .filter(Boolean)
    .join(' ')
}

export function Today() {
  const date = usePlannerDate()
  const { hash, search } = useLocation()
  const holidaySetting = new URLSearchParams(search).get('holidays')
  const { account, preferences } = useWorkspace()
  const modules = useModules(account.id).data?.modules ?? []
  const [draft, setDraft] = useState<Draft>()
  const [eventDraft, setEventDraft] = useState<string>()
  const query = usePlannerQuery<Dashboard>('today', '/today?date=' + date.day)
  const unified = usePlannerQuery<SchedulePage>(
    'schedule',
    '/schedule?' + new URLSearchParams({ from: date.day, to: shift(date.day, 8) }),
  )
  const save = usePlannerWrite('tasks')
  const training = usePlannerWrite('fitness')
  const ruleWrite = usePlannerWrite('routines')
  const permitted = new Set(modules.filter((entry) => entry.enabled).map((entry) => entry.moduleId))
  const openTasks = usePlannerQuery<TaskPage>(
    'tasks',
    '/tasks?status=open&limit=100',
    date.day === date.today && permitted.has('tasks'),
  )
  const data = query.data?.date === date.day && !query.isPlaceholderData ? query.data : undefined
  const enabled = data?.enabled.filter((id) => permitted.has(id)) ?? []
  const formatDate = (day: string, options: Intl.DateTimeFormatOptions) =>
    asDate(day).toLocaleDateString(preferences.locale, options)
  const status = enabled
    .filter((id) => id !== 'groceries')
    .map((id) => ({
      ...sections[id],
      id,
      ...(data?.progress[id] ?? noProgress),
    }))
  const overall = status.reduce(
    (sum, row) => ({ completed: sum.completed + row.completed, total: sum.total + row.total }),
    noProgress,
  )
  const showTasks = enabled.includes('tasks')
  const showEvents = enabled.includes('calendar')
  const events = showEvents && data ? [...data.events, ...data.upcoming] : []
  const eventDates = new Map(
    events.map((event) => ['event-' + event.id + ':' + (event.occurrenceDate ?? ''), event]),
  )
  const eventTime = (event: CalendarEvent) =>
    event.displayStart < date.day || !event.startsAt
      ? null
      : new Intl.DateTimeFormat(preferences.locale, {
          timeZone: preferences.timezone,
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
        }).format(new Date(event.startsAt))
  const dueDate = (day: string) =>
    day === date.today ? 'Today' : formatDate(day, { day: 'numeric', month: 'short' })
  const comingUp = [
    ...calendarList(
      events,
      showEvents
        ? holidaysInRange(date.day, shift(date.day, 30), readHolidayRegion(holidaySetting))
        : [],
      date.day,
      holidaySetting,
    )
      .map((entry) => {
        const event = eventDates.get(entry.key)
        return {
          ...entry,
          metadata: [dueDate(entry.date), event && eventTime(event)].filter(Boolean).join(' · '),
          kind: entry.holiday ? ('holiday' as const) : ('event' as const),
        }
      })
      .filter((entry) => entry.holiday || entry.date > date.day),
    ...(unified.data?.items ?? [])
      .filter(
        (entry) =>
          permitted.has(entry.domain) &&
          entry.date > date.day &&
          ((entry.kind === 'bill' && entry.state !== 'paid') || entry.kind === 'commitment'),
      )
      .map((entry) => ({
        ...entry,
        metadata: [
          entry.payment &&
            formatMoney(entry.payment.amountMinor, entry.payment.currency, preferences.locale),
          entry.payment?.automatic ? 'Automatic' : null,
          dueDate(entry.date),
          entry.time,
        ]
          .filter(Boolean)
          .join(' · '),
      })),
  ].sort((a, b) => a.date.localeCompare(b.date))
  const showRoutines = enabled.includes('self-care')
  const showHabits = enabled.includes('rules')
  useEffect(() => {
    if (showRoutines && hash === '#trackers') {
      document.getElementById('trackers')?.scrollIntoView({ block: 'start' })
    }
  }, [showRoutines, hash])
  const workouts = enabled.includes('fitness') ? (data?.workouts ?? []) : []
  const meals = enabled.includes('groceries') ? (data?.meals ?? []) : []
  const checkIn = showRoutines ? data?.checkIn : null
  const backlog = data?.backlog ?? []
  const backlogIds = new Set(backlog.map((task) => task.id))
  const tasksWithoutTime = [
    ...(data?.tasks ?? []).filter((task) => !task.scheduledDate && !backlogIds.has(task.id)),
    ...(openTasks.data?.items ?? []).filter(
      (task) =>
        !task.scheduledDate &&
        !task.seriesId &&
        !backlogIds.has(task.id) &&
        !data?.tasks.some((shown) => shown.id === task.id),
    ),
  ]
  const responsibilities = [...backlog, ...tasksWithoutTime]
  const isOverdue = (task: Task): boolean =>
    !task.completedAt && Boolean(task.deadline && task.deadline < date.today)
  const showsOverdue = [...(showTasks ? (data?.tasks ?? []) : []), ...responsibilities].some(
    isOverdue,
  )
  const responsibilityIds = new Set(responsibilities.map(({ id }) => id))
  const extraActivities = (unified.data?.items ?? []).filter(
    ({ kind, domain, sourceId, date: when }) =>
      when === date.day &&
      permitted.has(domain) &&
      (kind !== 'deadline' || !responsibilityIds.has(sourceId)) &&
      ['bill', 'review', 'shopping', 'commitment', 'deadline'].includes(kind),
  )
  const quickHabits = [
    ...(showHabits ? (data?.habits ?? []) : []),
    ...(showRoutines ? (data?.routines ?? []) : []),
  ].filter((item) => !item.time || item.state === 'skipped')
  const carryOverCount = backlog.filter((task) =>
    task.scheduledDate
      ? task.scheduledDate < date.today
      : Boolean(task.deadline && task.deadline < date.today),
  ).length
  const schedule: ScheduleRow[] = [
    ...extraActivities.map((entry) => ({
      key: entry.key,
      title: entry.title,
      metadata: activityLabels[entry.kind],
      time: entry.time,
      kind: entry.kind,
      done: entry.state === 'completed' || entry.state === 'paid',
      href: entry.href,
      toggle: entry.actions.includes('toggle-task')
        ? () => save.mutate(scheduledTaskToggle(entry))
        : undefined,
      busy: save.isPending,
    })),
    ...(showTasks
      ? (data?.tasks ?? [])
          .filter((task) => task.scheduledDate === date.day)
          .map((task) => ({
            key: 'task-' + task.id,
            title: task.title,
            time: task.scheduledTime,
            kind: 'task' as const,
            metadata:
              isOverdue(task) && task.deadline
                ? 'Overdue ' + dueDate(task.deadline)
                : (task.category?.name ??
                  (task.deadline ? 'Due ' + dueDate(task.deadline) : 'Task')),
            done: Boolean(task.completedAt),
            toggle:
              !task.seriesId || task.occurrenceDate
                ? () => save.mutate(taskToggle(task))
                : undefined,
            busy: save.isPending,
            edit: () => setDraft({ id: task.id, occurrenceDate: task.occurrenceDate }),
          }))
      : []),
    ...(showEvents
      ? (data?.events ?? []).map((event) => ({
          key: 'event-' + event.id + event.occurrenceDate,
          title: event.title,
          time: eventTime(event),
          metadata: [event.category ?? 'Event', elapsedMinutes(event.startsAt, event.endsAt)]
            .filter(Boolean)
            .join(' · '),
          kind: 'event' as const,
          href: calendarDayHref(date.day, holidaySetting, event.id),
        }))
      : []),
    ...workouts.map((plan) => ({
      key: 'workout-' + plan.id,
      title: plan.title,
      time: plan.time,
      kind: 'workout' as const,
      metadata: (plan.category ?? 'Wellbeing') + ' · ' + plan.duration + ' min',
      done: plan.logged,
      toggle: () => toggleWorkout(plan),
      busy: training.isPending,
      href: '/fitness?' + new URLSearchParams({ date: date.day, record: plan.id }),
    })),
    ...meals.map((meal) => ({
      key: 'meal-' + meal.id,
      title: meal.title,
      time: null,
      kind: 'meal' as const,
      metadata: meal.slot,
    })),
    ...(showRoutines ? (data?.routines ?? []) : [])
      .concat(showHabits ? (data?.habits ?? []) : [])
      .filter((item) => item.time && item.state !== 'skipped')
      .map((item) => ({
        key: 'rule-' + item.id,
        title: item.title,
        time: item.time,
        kind: item.kind,
        metadata:
          item.kind === 'routine' ? 'Routine' : item.kind === 'habit' ? 'Habit' : 'Self-care',
        done: item.state === 'completed',
        routine: item.kind === 'routine' ? item : undefined,
        toggle:
          item.kind !== 'routine'
            ? () =>
                ruleWrite.mutate({
                  path: '/rules/' + item.id + '/occurrences/' + item.date,
                  method: 'PUT',
                  body: { state: item.state === 'completed' ? 'open' : 'completed' },
                })
            : undefined,
        busy: ruleWrite.isPending,
        href:
          (item.kind === 'habit' ? '/plan/routines' : '/self-care') +
          '?' +
          new URLSearchParams({
            date: date.day,
            record: item.id,
            ...(item.kind === 'habit' && { section: 'rules' }),
          }),
      })),
  ].sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'))

  function toggleWorkout(plan: WorkoutPlan): void {
    if (training.isPending) return
    if (plan.logId) {
      if (window.confirm('Reopen this workout and remove its linked log?')) {
        training.mutate({ path: '/fitness/logs/' + plan.logId, method: 'DELETE' })
      }
      return
    }
    training.mutate({
      path: '/fitness/plans/' + plan.id + '/complete',
      method: 'POST',
      body: { date: date.day },
    })
  }

  function upcomingRow(entry: (typeof comingUp)[number]) {
    const Icon =
      entry.kind === 'holiday' ? CalendarDays : (activityIcons[entry.kind] ?? CalendarDays)
    return (
      <Link className="today-upcoming-row" to={entry.href} aria-label={entry.title} key={entry.key}>
        <span className="today-activity-icon" data-kind={entry.kind}>
          <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
        </span>
        <div className="today-item-copy">
          <strong>{entry.title}</strong>
          <small>{entry.metadata}</small>
        </div>
        <span className="today-row-action">
          <MoreHorizontal size={18} aria-hidden="true" />
        </span>
      </Link>
    )
  }

  const showUpcoming = showEvents || permitted.has('money') || permitted.has('rules')
  const scheduleTitle =
    date.day === date.today
      ? 'Today’s schedule'
      : formatDate(date.day, { weekday: 'long' }) + ' schedule'
  const eventCount = showEvents ? (data?.events.length ?? 0) : 0
  const eventCountLabel = eventCount === 1 ? '1 event' : eventCount + ' events'
  const openResponsibilityCount = responsibilities.filter((task) => !task.completedAt).length

  return (
    <div className="today-page today-v2">
      <TodayHeader date={date} />
      {query.isFetching && !data && <Loading label="Loading your day…" />}
      {query.error &&
        (data ? (
          <ErrorNotice error={query.error} />
        ) : (
          <RequestFailure error={query.error} retry={() => void query.refetch()} />
        ))}
      {save.error && <ErrorNotice error={save.error} />}
      {training.error && <ErrorNotice error={training.error} />}
      {ruleWrite.error && <ErrorNotice error={ruleWrite.error} />}
      {data && (
        <>
          <div className="today-layout">
            <div className="today-main">
              {date.day === date.today && (
                <TodayBriefing
                  day={date.day}
                  planned={schedule.length}
                  unfinished={openResponsibilityCount}
                  upcoming={comingUp[0]?.title}
                  calendar={showEvents}
                  holidays={holidaySetting}
                  canAddTask={showTasks}
                  addTask={() => setDraft({})}
                />
              )}
              <Card
                title={scheduleTitle}
                className="today-card today-schedule"
                action={
                  (showTasks || showEvents) && (
                    <details
                      className="today-add-menu"
                      onBlur={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget))
                          event.currentTarget.open = false
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                          event.currentTarget.open = false
                          event.currentTarget.querySelector('summary')?.focus()
                        }
                      }}
                    >
                      <summary className="pill today-outline">
                        <Plus size={17} aria-hidden="true" />
                        Add
                        <ChevronDown size={15} aria-hidden="true" />
                      </summary>
                      <div className="today-menu-panel">
                        {showTasks && (
                          <button
                            type="button"
                            onClick={(event) => {
                              event.currentTarget.closest('details')?.removeAttribute('open')
                              setDraft({})
                            }}
                          >
                            Add task
                          </button>
                        )}
                        {showEvents && (
                          <button
                            type="button"
                            onClick={(event) => {
                              event.currentTarget.closest('details')?.removeAttribute('open')
                              setEventDraft(date.day)
                            }}
                          >
                            Add event
                          </button>
                        )}
                      </div>
                    </details>
                  )
                }
              >
                <p className="today-card-caption">
                  {schedule.length} planned{eventCount > 0 && ' · ' + eventCountLabel}
                </p>
                {unified.error && (
                  <ErrorNotice
                    error={unified.error}
                    message="Some scheduled activities could not be loaded."
                  />
                )}
                {!schedule.length && !unified.isPending && (
                  <Empty>No scheduled activities. The day is yours to plan.</Empty>
                )}
                {schedule.map((item) => {
                  const Icon = activityIcons[item.kind] ?? ClipboardList
                  const time =
                    item.time ??
                    (item.kind === 'event'
                      ? 'All day'
                      : item.kind === 'deadline' || item.kind === 'bill'
                        ? 'Due'
                        : 'Any time')
                  const done = Boolean(item.done)
                  const icon = (
                    <span className="today-activity-icon" data-kind={item.kind}>
                      <Icon size={23} strokeWidth={1.55} aria-hidden="true" />
                    </span>
                  )
                  if (item.routine) {
                    const steps = item.routine.steps
                    return (
                      <details className="today-schedule-item today-routine" key={item.key}>
                        <summary className="today-schedule-row">
                          <span className="today-item-time">{time}</span>
                          {icon}
                          <span className="today-item-copy">
                            <strong>{item.title}</strong>
                            <small>{item.metadata}</small>
                          </span>
                          <small className="today-step-count">
                            {steps.filter(({ completed }) => completed).length}/{steps.length} steps
                          </small>
                          <ChevronDown size={16} aria-hidden="true" />
                        </summary>
                        <div className="today-routine-steps">
                          <RuleOccurrenceSteps occurrence={item.routine} compact />
                          {item.href && (
                            <Link className="today-text-action" to={item.href}>
                              Open routine <ArrowRight size={14} aria-hidden="true" />
                            </Link>
                          )}
                        </div>
                      </details>
                    )
                  }
                  return (
                    <div
                      className="today-schedule-item today-schedule-row"
                      data-done={done}
                      key={item.key}
                    >
                      <span className="today-item-time">{time}</span>
                      {icon}
                      <div className="today-item-copy">
                        {item.href ? (
                          <Link to={item.href}>{item.title}</Link>
                        ) : (
                          <strong>{item.title}</strong>
                        )}
                        <small>{item.metadata}</small>
                      </div>
                      {item.toggle && (
                        <fieldset disabled={item.busy}>
                          <Toggle
                            label={
                              (done ? 'Reopen scheduled ' : 'Complete scheduled ') + item.title
                            }
                            value={done}
                            onClick={item.toggle}
                          />
                        </fieldset>
                      )}
                      {item.edit ? (
                        <button
                          type="button"
                          className="today-row-action"
                          aria-label={'Edit scheduled ' + item.title}
                          onClick={item.edit}
                        >
                          <MoreHorizontal size={19} aria-hidden="true" />
                        </button>
                      ) : (
                        item.href && (
                          <Link
                            className="today-row-action"
                            to={item.href}
                            aria-label={'Open ' + item.title}
                          >
                            <MoreHorizontal size={19} aria-hidden="true" />
                          </Link>
                        )
                      )}
                    </div>
                  )
                })}
              </Card>

              {showTasks && (
                <Card
                  title="Unscheduled tasks"
                  className="today-card today-responsibilities"
                  action={
                    <div className="today-actions">
                      {date.day === date.today && carryOverCount > 0 && (
                        <button
                          className="pill today-outline"
                          type="button"
                          disabled={save.isPending}
                          onClick={() =>
                            save.mutate({ path: '/tasks/carry-over/today', method: 'PATCH' })
                          }
                        >
                          <RefreshCw size={15} aria-hidden="true" />
                          Carry forward{!data.truncated && ' (' + carryOverCount + ')'}
                        </button>
                      )}
                      <button
                        className="pill today-outline"
                        type="button"
                        onClick={() => setDraft({})}
                      >
                        <Plus size={16} aria-hidden="true" />
                        Add task
                      </button>
                    </div>
                  }
                >
                  <p className="today-card-caption">
                    {openResponsibilityCount} open
                    {backlog.length > 0 && ' · ' + backlog.length + ' unfinished from earlier'}
                  </p>
                  {openTasks.error && date.day === date.today && (
                    <ErrorNotice error={openTasks.error} />
                  )}
                  {!responsibilities.length && (
                    <Empty>No unscheduled or unfinished tasks for this view.</Empty>
                  )}
                  {responsibilities.map((task) => (
                    <div
                      className="today-responsibility-row"
                      data-done={Boolean(task.completedAt)}
                      key={task.id}
                    >
                      <fieldset disabled={save.isPending}>
                        <Toggle
                          label={(task.completedAt ? 'Reopen ' : 'Complete ') + task.title}
                          value={Boolean(task.completedAt)}
                          onClick={() => save.mutate(taskToggle(task))}
                        />
                      </fieldset>
                      <span className="today-item-copy">
                        <strong>{task.title}</strong>
                        {task.deadline && (
                          <small className={task.overdue ? 'danger' : undefined}>
                            {task.overdue ? 'Overdue ' : 'Due '}
                            {dueDate(task.deadline)}
                          </small>
                        )}
                      </span>
                      {task.category && <span className="today-tag">{task.category.name}</span>}
                      {backlogIds.has(task.id) && task.scheduledDate !== date.day && (
                        <button
                          type="button"
                          className="today-text-action today-carry-one"
                          disabled={save.isPending}
                          aria-label={'Move ' + task.title + ' to today'}
                          onClick={() =>
                            save.mutate({
                              path: '/tasks/' + task.id + '/schedule',
                              method: 'PATCH',
                              body: { date: date.day },
                            })
                          }
                        >
                          <RefreshCw size={14} aria-hidden="true" />
                          Move to today
                        </button>
                      )}
                      <button
                        type="button"
                        className="today-row-action"
                        aria-label={'Edit ' + task.title}
                        onClick={() =>
                          setDraft({ id: task.id, occurrenceDate: task.occurrenceDate })
                        }
                      >
                        <MoreHorizontal size={19} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  {Boolean(openTasks.data?.nextOffset) && (
                    <p className="today-card-caption">
                      Showing results from the first 100 open tasks.{' '}
                      <Link to="/tasks" className="today-text-action">
                        Open Tasks
                      </Link>
                    </p>
                  )}
                </Card>
              )}
              {date.day === date.today && (
                <div className="today-assistance">
                  <TodayInsights showsOverdue={showsOverdue} />
                  <AssistanceIntroduction />
                </div>
              )}
            </div>

            <div className="today-sidebar">
              {showUpcoming && (
                <Card
                  title="Worth remembering"
                  className="today-card today-upcoming"
                  action={
                    showEvents && (
                      <Link
                        className="today-text-action coming-calendar"
                        to={calendarDayHref(date.day, holidaySetting)}
                      >
                        View calendar <ArrowRight size={16} aria-hidden="true" />
                      </Link>
                    )
                  }
                >
                  {!comingUp.length && <Empty>No upcoming commitments for this view.</Empty>}
                  {comingUp.slice(0, 3).map(upcomingRow)}
                  {comingUp.length > 3 && (
                    <details className="today-more-upcoming">
                      <summary>Show {comingUp.length - 3} more</summary>
                      {comingUp.slice(3).map(upcomingRow)}
                    </details>
                  )}
                </Card>
              )}
              <Card
                title="Daily progress"
                className="today-card today-progress"
                action={
                  data.progressComplete && overall.total > 0 ? (
                    <span>
                      {overall.completed} of {overall.total}
                    </span>
                  ) : undefined
                }
              >
                {!data.progressComplete ? (
                  <Empty>There are too many activities to calculate a complete daily total.</Empty>
                ) : overall.total > 0 ? (
                  <Bar value={percent(overall)} color="active" />
                ) : (
                  <Empty>No activities to complete for this day.</Empty>
                )}
                {(status.some(({ total }) => total > 0) || checkIn?.water != null) && (
                  <ul className="today-progress-list">
                    {status
                      .filter(({ total }) => total > 0)
                      .map(({ id, title, completed, total }) => (
                        <li key={id}>
                          <Link className="today-text-action" to={'/' + id + '?date=' + date.day}>
                            {id === 'fitness' ? (
                              <Dumbbell size={17} aria-hidden="true" />
                            ) : (
                              <CheckCircle2 size={17} aria-hidden="true" />
                            )}
                            {completed}/{total} {title.toLowerCase()}
                          </Link>
                        </li>
                      ))}
                    {checkIn?.water != null && (
                      <li>
                        <a className="today-text-action" href="#trackers">
                          <Droplet size={16} aria-hidden="true" />
                          {checkIn.water} glasses
                        </a>
                      </li>
                    )}
                  </ul>
                )}
              </Card>
              {(showHabits || showRoutines) && (
                <Card
                  title="Habits and routines"
                  className="today-card today-habits"
                  action={
                    quickHabits.length > 0 && (
                      <span>
                        {quickHabits.filter((item) => item.state === 'completed').length} of{' '}
                        {quickHabits.length}
                      </span>
                    )
                  }
                >
                  {!quickHabits.length && (
                    <Empty>
                      {[...data.routines, ...data.habits].some(({ time }) => time)
                        ? 'Timed routines and habits are in the schedule.'
                        : 'No habits or routines planned.'}
                    </Empty>
                  )}
                  {quickHabits.map((item) =>
                    item.kind === 'routine' ? (
                      <details className="today-habit-routine" key={item.id}>
                        <summary>
                          <HeartPulse size={17} aria-hidden="true" />
                          <span>{item.title}</span>
                          <small>
                            {item.steps.filter(({ completed }) => completed).length}/
                            {item.steps.length} steps
                          </small>
                          <ChevronDown size={14} aria-hidden="true" />
                        </summary>
                        <RuleOccurrenceSteps occurrence={item} compact />
                      </details>
                    ) : (
                      <RuleOccurrenceContent key={item.id} occurrence={item} compact />
                    ),
                  )}
                  <div className="today-habit-links">
                    {showHabits && (
                      <Link
                        className="today-text-action"
                        to={'/plan/routines?section=rules&date=' + date.day}
                      >
                        Open habits <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    )}
                    {showRoutines && (
                      <Link className="today-text-action" to={'/self-care?date=' + date.day}>
                        Open self-care <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </Card>
              )}
              {showRoutines && (
                <div id="trackers">
                  <Card title="Quick check-in" className="today-card today-check-in">
                    <CheckInTrackers key={date.day} day={date.day} checkIn={checkIn ?? null} />
                  </Card>
                </div>
              )}
            </div>
          </div>
          {(data.truncated || unified.data?.truncated) && (
            <p className="muted">Showing the first results. Open a module to see more.</p>
          )}
        </>
      )}
      {draft && <DashboardEditor draft={draft} day={date.day} close={() => setDraft(undefined)} />}
      {eventDraft && <EventEditor day={eventDraft} close={() => setEventDraft(undefined)} />}
    </div>
  )
}

function DashboardEditor({ draft, day, close }: { draft: Draft; day: string; close: () => void }) {
  const task = usePlannerQuery<Task>('tasks', '/tasks/' + draft.id, Boolean(draft.id))
  if (draft.id && task.isPending) return <Loading label="Loading task…" />
  if (draft.id && task.error)
    return <RequestFailure error={task.error} retry={() => void task.refetch()} />
  return (
    <TaskEditor
      task={draft.id ? task.data : undefined}
      occurrenceDate={draft.occurrenceDate}
      day={day}
      close={close}
    />
  )
}
