import { useState } from 'react'
import type { ReactElement } from 'react'
import {
  ArrowRight,
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Plus,
  Repeat2,
  Sparkles,
} from 'lucide-react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { asDate, shift } from '../../shared/planner/model'
import { datesInWeek, usePlannerDate } from '../../shared/planner/planner-date'
import { Toggle } from '../../shared/ui/planner-ui'
import { holidaysInRange, readHolidayRegion } from '../calendar/calendar-holidays'
import { EventEditor } from '../calendar/event-editor'
import type { TrainingPeriod } from '../fitness/fitness-api'
import type { SchedulePage, ScheduledActivity } from '../calendar/schedule-api'
import type { Task, TaskPage } from '../tasks/task-api'
import { taskToggle } from '../tasks/task-api'
import { TaskEditor } from '../tasks/task-editor'
import { RoutineCreation } from '../rules/routine-creation'
import { RuleEditor } from '../rules/rule-editor'
import type { RuleKind, RuleSection } from '../rules/rule-api'
import { RuleWorkspace } from '../rules/Rules'
import type { ModuleSetting } from '../workspace/workspace-api'
import { useWorkspace } from '../workspace/workspace-context'
import {
  completed,
  isDeadline,
  isRoutine,
  PlanActivityLink,
  PlanFilters,
  PlanWeekGrid,
} from './plan-week-grid'

type PlanEditor = 'task' | 'event' | 'regular' | RuleKind
interface PlanningInsight {
  key: string
  kind: string
  title: string
  href: string
  domain: string
}

const hrefForTask = (task: Task, day: string): string =>
  '/tasks?' +
  new URLSearchParams({
    record: task.id,
    date: task.occurrenceDate ?? task.scheduledDate ?? task.deadline ?? day,
  })

export function PlanPage(): ReactElement {
  const { day, today, firstDay, setDay } = usePlannerDate()
  const { preferences } = useWorkspace()
  const [params] = useSearchParams()
  const [editor, edit] = useState<PlanEditor>()
  const modules = useOutletContext<ModuleSetting[]>()
  const enabled = new Set(
    modules.filter((module) => module.enabled).map(({ moduleId }) => moduleId),
  )
  const holidays = readHolidayRegion(params.get('holidays'))
  const hasTasks = enabled.has('tasks')
  const hasCalendar = enabled.has('calendar')
  const hasRoutines = enabled.has('rules') || enabled.has('self-care')
  const days = datesInWeek(day, firstDay)
  const from = days[0]
  const end = days[6]
  const to = shift(end, 1)
  const range = new URLSearchParams({ from, to })
  const query = usePlannerQuery<SchedulePage>('schedule', '/schedule?' + range)
  const weeklyTasks = usePlannerQuery<TaskPage>('tasks', '/tasks?' + range, hasTasks)
  const openTasks = usePlannerQuery<TaskPage>('tasks', '/tasks?status=open&limit=100', hasTasks)
  const unscheduled = (openTasks.data?.items ?? []).filter(
    (task) => !task.scheduledDate && !task.seriesId,
  )
  const carry = usePlannerQuery<Task[]>(
    'tasks',
    '/tasks/carry-over',
    hasTasks && days.includes(today),
  )
  const training = usePlannerQuery<TrainingPeriod>(
    'fitness',
    '/fitness?' + range,
    enabled.has('fitness') && days.includes(today),
  )
  const trainingPeriod = training.data
  const workoutsToPlan =
    trainingPeriod &&
    !trainingPeriod.truncated &&
    (trainingPeriod.stats.logged > 0 || trainingPeriod.stats.planned > 0)
      ? Math.max(
          0,
          trainingPeriod.goal -
            trainingPeriod.stats.logged -
            trainingPeriod.plans.filter((plan) => plan.date >= today && !plan.logged).length,
        )
      : 0
  const assistance = usePlannerQuery<{ items: PlanningInsight[] }>(
    'assistance',
    '/assistance/insights',
    days.includes(today),
  )
  const tasksWrite = usePlannerWrite('tasks')
  const activities = query.data?.items ?? []
  const routines = activities.filter((item) => isRoutine(item) && item.date === day)
  const weekTasks = (weeklyTasks.data?.items ?? []).filter(
    ({ occurrenceState }) => occurrenceState !== 'skipped',
  )
  const suggestions = (assistance.data?.items ?? []).filter(
    ({ kind, domain }) =>
      modules.some(({ moduleId, enabled: visible }) => moduleId === domain && visible) &&
      ['schedule-conflict', 'shopping', 'missed-commitments'].includes(kind),
  )
  const approaching = activities.find(
    (item) =>
      item.kind === 'deadline' &&
      !completed(item) &&
      item.date >= today &&
      item.date < shift(today, 4) &&
      weekTasks.some((task) => task.id === item.sourceId && !task.scheduledDate),
  )
  const canAdd = hasTasks || hasCalendar || hasRoutines
  const suggestionsAvailable = Boolean(
    carry.data?.length || approaching || suggestions.length || workoutsToPlan,
  )
  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    asDate(date).toLocaleDateString(preferences.locale, options)
  const dateLabel =
    format(from, { day: 'numeric', month: 'short' }) +
    ' – ' +
    format(end, { day: 'numeric', month: 'short', year: 'numeric' })

  function calendarLink(view: string): string {
    const target = new URLSearchParams({ date: day, view })
    const holidays = params.get('holidays')
    if (holidays) target.set('holidays', holidays)
    return '/calendar?' + target
  }

  const addItems: { kind: PlanEditor; enabled: boolean }[] = [
    { kind: 'task', enabled: hasTasks },
    { kind: 'event', enabled: hasCalendar },
    { kind: 'regular', enabled: hasRoutines },
    { kind: 'commitment', enabled: enabled.has('rules') },
  ]

  const weekMetrics = [
    { label: 'Events', Icon: CalendarDays, kind: 'event', enabled: hasCalendar },
    { label: 'Tasks', Icon: CheckSquare, kind: 'task', enabled: hasTasks },
    { label: 'Workouts', Icon: Dumbbell, kind: 'workout', enabled: enabled.has('fitness') },
    { label: 'Routines', Icon: Repeat2, kind: 'routine', enabled: hasRoutines },
  ]
    .filter((metric) => metric.enabled)
    .map((metric) => ({
      ...metric,
      count: activities.filter((item) =>
        metric.kind === 'routine' ? isRoutine(item) : item.kind === metric.kind,
      ).length,
    }))
  const showOverview = weekMetrics.some(({ count }) => count > 0)
  const focusTasks = [...weekTasks]
    .sort((a, b) => Number(b.scheduledDate === day) - Number(a.scheduledDate === day))
    .slice(0, 5)
  return (
    <>
      <div className="plan-heading">
        <div>
          <h1>Plan your week.</h1>
          <p>Schedule, organise and stay on top of what’s ahead.</p>
        </div>
        <div className="plan-toolbar">
          {canAdd && (
            <details className="plan-add">
              <summary className="pill primary">
                <Plus size={17} aria-hidden="true" /> Add
              </summary>
              <div>
                {addItems
                  .filter((item) => item.enabled)
                  .map(({ kind }) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={(event) => {
                        event.currentTarget.closest('details')?.removeAttribute('open')
                        edit(kind)
                      }}
                    >
                      Add {kind === 'regular' ? 'routine or habit' : kind}
                    </button>
                  ))}
              </div>
            </details>
          )}
          <div className="plan-period" role="group" aria-label="Change week">
            <button type="button" aria-label="Previous week" onClick={() => setDay(shift(day, -7))}>
              <ChevronLeft size={19} />
            </button>
            <button type="button" className="pill" onClick={() => setDay(today)}>
              <CalendarDays size={17} aria-hidden="true" /> This week
            </button>
            <button type="button" aria-label="Next week" onClick={() => setDay(shift(day, 7))}>
              <ChevronRight size={19} />
            </button>
          </div>
        </div>
      </div>
      {suggestionsAvailable && (
        <section className="plan-assistance" aria-labelledby="plan-assistance-title">
          <Sparkles size={34} strokeWidth={1.4} aria-hidden="true" />
          <div>
            <h2 id="plan-assistance-title">A few things to plan</h2>
            {Boolean(carry.data?.length) && (
              <p>
                There are unfinished tasks you can bring into today.{' '}
                <Link to="/tasks">
                  Review carried-over tasks <ArrowRight size={14} />
                </Link>
              </p>
            )}
            {approaching && (
              <p>
                {approaching.title} is due {format(approaching.date, { weekday: 'long' })}.{' '}
                <Link to={approaching.href}>
                  Choose a date <ArrowRight size={14} />
                </Link>
              </p>
            )}
            {workoutsToPlan > 0 && (
              <p>
                {workoutsToPlan === 1
                  ? 'One more workout would'
                  : workoutsToPlan + ' more workouts would'}{' '}
                help you reach this week’s workout goal.
                <Link to={'/fitness?date=' + today}>
                  Plan workouts <ArrowRight size={14} />
                </Link>
              </p>
            )}
            {suggestions.slice(0, 2).map(({ key, title, href }) => (
              <p key={key}>
                {title}.{' '}
                <Link to={href}>
                  Review <ArrowRight size={14} />
                </Link>
              </p>
            ))}
          </div>
        </section>
      )}
      {query.error && query.data && <ErrorNotice error={query.error} />}
      {query.data?.truncated && (
        <p role="status">
          This week has more activities than can be shown. Open the Calendar to view a shorter
          period.
        </p>
      )}
      {tasksWrite.error && <ErrorNotice error={tasksWrite.error} />}
      <div className="plan-columns">
        <section className="plan-panel plan-calendar" aria-labelledby="plan-week-title">
          <div className="plan-panel-head">
            <h2 id="plan-week-title">{dateLabel}</h2>
            {hasCalendar && (
              <nav className="plan-view-switch" aria-label="Calendar view">
                <Link to={calendarLink('day')}>Day</Link>
                <span aria-current="page">Week</span>
                <Link to={calendarLink('month')}>Month</Link>
              </nav>
            )}
          </div>
          <details className="plan-calendar-filters">
            <summary>Calendar filters</summary>
            <PlanFilters modules={modules} />
          </details>
          {query.isPending ? (
            <Loading label="Loading your week…" />
          ) : query.data ? (
            <PlanWeekGrid
              days={days}
              day={day}
              today={today}
              select={setDay}
              items={activities}
              holidays={hasCalendar ? holidaysInRange(from, to, holidays) : []}
            />
          ) : (
            <RequestFailure error={query.error} retry={() => void query.refetch()} />
          )}
        </section>
        <aside className="plan-context" aria-label="Weekly overview and lists">
          {showOverview && (
            <section className="plan-panel plan-glance">
              <h2>This week at a glance</h2>
              <dl>
                {weekMetrics.map(({ label, Icon, count }) => (
                  <div key={label}>
                    <dt>
                      <Icon size={20} aria-hidden="true" />
                      {label}
                    </dt>
                    <dd>{count}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {hasTasks && (
            <section className="plan-panel plan-list">
              <div className="plan-panel-head">
                <h2>Tasks</h2>
                <Link to={'/tasks?' + new URLSearchParams({ date: day, view: 'all' })}>
                  View all <ArrowRight size={14} />
                </Link>
              </div>
              {weeklyTasks.error && <ErrorNotice error={weeklyTasks.error} />}
              {weeklyTasks.isPending && <Loading label="Loading tasks…" />}
              {focusTasks
                .filter((task) => !task.seriesId || task.occurrenceDate)
                .map((task) => (
                  <div
                    className="plan-list-row"
                    key={task.id + (task.occurrenceDate ?? '')}
                    data-done={Boolean(task.completedAt)}
                  >
                    <fieldset disabled={tasksWrite.isPending}>
                      <Toggle
                        value={Boolean(task.completedAt)}
                        label={'Complete ' + task.title}
                        onClick={() => tasksWrite.mutate(taskToggle(task))}
                      />
                    </fieldset>
                    <Link to={hrefForTask(task, day)}>{task.title}</Link>
                    {task.category && <small>{task.category.name}</small>}
                  </div>
                ))}
              {unscheduled.length > 0 && (
                <div className="plan-unscheduled">
                  <h3>Unscheduled</h3>
                  {unscheduled.slice(0, 3).map((task) => (
                    <Link key={task.id} to={hrefForTask(task, day)}>
                      {task.title} <ArrowRight size={14} />
                    </Link>
                  ))}
                </div>
              )}
              <button className="plan-list-add" type="button" onClick={() => edit('task')}>
                <Plus size={17} /> Add task
              </button>
            </section>
          )}
          {hasRoutines && (
            <section className="plan-panel plan-list plan-routines-preview">
              <div className="plan-panel-head">
                <h2>Routines</h2>
                <Link to={'/plan/routines?date=' + day}>
                  View all <ArrowRight size={14} />
                </Link>
              </div>
              {routines.length > 0 && (
                <p>{format(day, { weekday: 'long', day: 'numeric', month: 'short' })}</p>
              )}
              {routines.slice(0, 5).map((item) => (
                <div className="plan-list-row" key={item.key} data-done={completed(item)}>
                  <Repeat2 size={17} aria-hidden="true" />
                  <Link to={item.href}>{item.title}</Link>
                  {item.progress ? (
                    <small>
                      {item.progress.completed}/{item.progress.total} steps
                    </small>
                  ) : completed(item) ? (
                    <small>Done</small>
                  ) : null}
                </div>
              ))}
              <button className="plan-list-add" type="button" onClick={() => edit('regular')}>
                <Plus size={17} /> {enabled.has('self-care') ? 'Add routine' : 'Add habit'}
              </button>
            </section>
          )}
          {!canAdd && !showOverview && (
            <Link className="pill" to="/settings/profile#capabilities">
              Choose planning modules
            </Link>
          )}
        </aside>
      </div>
      {editor === 'task' && <TaskEditor day={day} close={() => edit(undefined)} />}
      {editor === 'event' && <EventEditor day={day} close={() => edit(undefined)} />}
      {editor === 'regular' && (
        <RoutineCreation
          day={day}
          simple={enabled.has('rules')}
          checklist={enabled.has('self-care')}
          close={() => edit(undefined)}
        />
      )}
      {editor && editor !== 'task' && editor !== 'event' && editor !== 'regular' && (
        <RuleEditor draft={{ kind: editor }} day={day} close={() => edit(undefined)} />
      )}
    </>
  )
}

export function PlanRoutines(): ReactElement {
  const modules = useOutletContext<ModuleSetting[]>()
  const [params, setParams] = useSearchParams()
  const { day } = usePlannerDate()
  const [creating, create] = useState(false)
  const addRequested = params.get('add') === 'routine'
  function closeCreation(): void {
    create(false)
    if (!addRequested) return
    const next = new URLSearchParams(params)
    next.delete('add')
    setParams(next, { replace: true })
  }
  const showRoutines = modules.some(({ moduleId, enabled }) => moduleId === 'self-care' && enabled)
  const showRules = modules.some(({ moduleId, enabled }) => moduleId === 'rules' && enabled)
  const requested = params.get('section')
  const section: RuleSection =
    requested === 'rules' || (!showRoutines && requested !== 'self-care') ? 'rules' : 'self-care'
  const sectionEnabled = section === 'rules' ? showRules : showRoutines
  return (
    <>
      <div className="plan-heading">
        <h1>Routines &amp; habits</h1>
        {(showRules || showRoutines) && (
          <button type="button" className="pill primary" onClick={() => create(true)}>
            <Plus size={16} aria-hidden="true" /> Add routine or habit
          </button>
        )}
      </div>
      {showRoutines && showRules && (
        <div
          className="plan-view-switch plan-routine-switch"
          role="group"
          aria-label="Routine view"
        >
          {(['self-care', 'rules'] as const).map((view) => (
            <button
              key={view}
              type="button"
              aria-pressed={view === section}
              onClick={() =>
                setParams((current) => {
                  const next = new URLSearchParams(current)
                  next.set('section', view)
                  next.delete('record')
                  return next
                })
              }
            >
              {view === 'self-care' ? 'Routines' : 'Habits & commitments'}
            </button>
          ))}
        </div>
      )}
      {sectionEnabled ? (
        <RuleWorkspace key={section} section={section} />
      ) : (
        <Link className="pill" to="/settings/profile#capabilities">
          Enable {section === 'rules' ? 'Habits & commitments' : 'Self-care'}
        </Link>
      )}
      {(creating || addRequested) && (showRules || showRoutines) && (
        <RoutineCreation
          simple={showRules}
          checklist={showRoutines}
          day={day}
          close={closeCreation}
        />
      )}
    </>
  )
}

export function PlanDeadlines(): ReactElement {
  const { day, today, setDay } = usePlannerDate()
  const { preferences } = useWorkspace()
  const to = shift(day, 30)
  const query = usePlannerQuery<SchedulePage>(
    'schedule',
    '/schedule?' + new URLSearchParams({ from: day, to }),
  )
  const items =
    query.data?.items.filter(
      (item) =>
        isDeadline(item) ||
        Boolean(item.deadline) ||
        item.kind === 'commitment' ||
        item.kind === 'review',
    ) ?? []
  const sections = new Map<string, ScheduledActivity[]>()
  for (const item of items) {
    const date = item.deadline ?? item.date
    const section = sections.get(date) ?? []
    section.push(item)
    sections.set(date, section)
  }
  const format = (date: string) =>
    asDate(date).toLocaleDateString(preferences.locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    })
  return (
    <>
      <div className="plan-heading">
        <div>
          <h1>Deadlines &amp; commitments</h1>
          <p>
            {format(day)} to {format(shift(to, -1))}
          </p>
        </div>
        <div className="plan-period" role="group" aria-label="Change deadline period">
          <button
            type="button"
            aria-label="Previous 30 days"
            onClick={() => setDay(shift(day, -30))}
          >
            <ChevronLeft size={19} />
          </button>
          <button type="button" className="pill" onClick={() => setDay(today)}>
            From today
          </button>
          <button type="button" aria-label="Next 30 days" onClick={() => setDay(to)}>
            <ChevronRight size={19} />
          </button>
        </div>
      </div>
      {query.isPending && <Loading label="Loading commitments…" />}
      {query.error && <RequestFailure error={query.error} retry={() => void query.refetch()} />}
      {query.data?.truncated && <p role="status">Some commitments couldn’t be shown.</p>}
      {query.data && !items.length && <p>No deadlines or commitments in this period.</p>}
      {[...sections]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, entries]) => (
          <section className="plan-panel plan-deadline-group" key={date}>
            <h2>{format(date)}</h2>
            {entries.map((item) => (
              <PlanActivityLink key={item.key} item={item} time={item.time ?? undefined} />
            ))}
          </section>
        ))}
    </>
  )
}
