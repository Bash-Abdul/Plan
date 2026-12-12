import { useEffect, useState } from 'react'
import { CalendarDays, Check, ChevronDown, Pencil, Sun } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import dayfoldMascot from '../../assets/dayfold-mascot.png'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { asDate, shift } from '../../shared/planner/model'
import { PlannerWeek, usePlannerDate } from '../../shared/planner/planner-date'
import { Add, Bar, Card, Empty, Toggle } from '../../shared/ui/planner-ui'
import type { SchedulePage } from '../calendar/schedule-api'
import { activityLabels, scheduledTaskToggle } from '../calendar/schedule-api'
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
import type { Task } from '../tasks/task-api'
import { TaskEditor } from '../tasks/task-editor'
import { TaskRow } from '../tasks/task-row'
import { useModules } from '../workspace/workspace-api'
import { useWorkspace } from '../workspace/workspace-context'
import { AssistanceIntroduction } from '../assistance/assistance-introduction'
import { TodayInsights } from './today-insights'
import { TodayReminders } from './today-reminders'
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

type Draft = { id?: string; occurrenceDate?: string }

const percent = ({ completed, total }: Progress) =>
  total ? Math.round((100 * completed) / total) : 0
const noProgress: Progress = { completed: 0, total: 0 }

export function Today() {
  const date = usePlannerDate()
  const { hash, search } = useLocation()
  const holidaySetting = new URLSearchParams(search).get('holidays')
  const { account, preferences } = useWorkspace()
  const modules = useModules(account.id).data?.modules ?? []
  const [draft, setDraft] = useState<Draft>()
  const query = usePlannerQuery<Dashboard>('today', '/today?date=' + date.day)
  const unified = usePlannerQuery<SchedulePage>(
    'schedule',
    '/schedule?' + new URLSearchParams({ from: date.day, to: shift(date.day, 1) }),
  )
  const save = usePlannerWrite('tasks')
  const training = usePlannerWrite('fitness')
  const ruleWrite = usePlannerWrite('routines')
  const permitted = new Set(modules.filter((entry) => entry.enabled).map((entry) => entry.moduleId))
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
  const summaries = status.filter(({ id }) => id !== 'calendar' && id !== 'rules')
  const showTasks = enabled.includes('tasks')
  const showEvents = enabled.includes('calendar')
  const comingUp =
    showEvents && data
      ? calendarList(
          [...data.events, ...data.upcoming],
          holidaysInRange(date.day, shift(date.day, 30), readHolidayRegion(holidaySetting)),
          date.day,
          holidaySetting,
        )
      : []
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
  const extraActivities = (unified.data?.items ?? []).filter(
    ({ kind }) =>
      kind === 'bill' ||
      kind === 'review' ||
      kind === 'shopping' ||
      kind === 'commitment' ||
      kind === 'activity' ||
      kind === 'deadline',
  )
  const schedule = [
    ...extraActivities.map((entry) => ({
      key: entry.key,
      title: activityLabels[entry.kind] + ' · ' + entry.title,
      time: entry.time,
      kind: 'projection' as const,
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
          time:
            event.displayStart < date.day || !event.startsAt
              ? null
              : new Intl.DateTimeFormat('en-GB', {
                  timeZone: preferences.timezone,
                  hour: '2-digit',
                  minute: '2-digit',
                  hourCycle: 'h23',
                }).format(new Date(event.startsAt)),
          kind: 'event' as const,
          href: calendarDayHref(date.day, holidaySetting, event.id),
        }))
      : []),
    ...workouts.map((plan) => ({
      key: 'workout-' + plan.id,
      title: plan.title,
      time: plan.time,
      kind: 'workout' as const,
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
      slot: meal.slot,
    })),
    ...(showRoutines ? (data?.routines ?? []) : [])
      .concat(showHabits ? (data?.habits ?? []) : [])
      .map((item) => ({
        key: 'rule-' + item.id,
        title: item.title,
        time: item.time,
        kind: item.kind,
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
          (item.kind === 'habit' ? '/rules' : '/self-care') +
          '?' +
          new URLSearchParams({ date: date.day, record: item.id }),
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

  function taskRow(task: Task) {
    return (
      <TaskRow
        key={task.id + (task.occurrenceDate ?? '')}
        task={task}
        disabled={save.isPending}
        onToggle={() => save.mutate(taskToggle(task))}
        onEdit={() => setDraft({ id: task.id, occurrenceDate: task.occurrenceDate })}
        compact
      />
    )
  }

  return (
    <div className="today-page">
      <section className="today-hero">
        <div className="today-date">
          <span className="today-label">
            <Sun size={17} /> {date.day === date.today ? 'Today' : 'Day view'}
          </span>
          <h1>{formatDate(date.day, { weekday: 'long' })}</h1>
          <time dateTime={date.day}>
            {formatDate(date.day, { day: 'numeric', month: 'long', year: 'numeric' })}
          </time>
        </div>
        <img className="today-mascot" src={dayfoldMascot} width={184} height={184} alt="" />
        <div className="today-progress" aria-live="polite">
          <h2>Daily progress</h2>
          {data &&
            (!data.progressComplete ? (
              <p>There are too many activities to calculate a complete daily total.</p>
            ) : overall.total ? (
              <>
                <p className="today-score">{percent(overall)}%</p>
                <p>
                  {overall.completed} of {overall.total} planned activities complete
                </p>
                <Bar value={percent(overall)} />
              </>
            ) : (
              <p>No activities to complete for this day.</p>
            ))}
          {status.some((item) => item.total > 0) && (
            <ul className="today-legend">
              {status
                .filter((item) => item.total > 0)
                .map((item) => (
                  <li key={item.id}>
                    <span className="dot" style={{ background: 'var(--' + item.color + ')' }} />
                    <span>{item.title}</span>
                    <b>
                      {item.completed}/{item.total}
                    </b>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </section>
      <PlannerWeek {...date} />
      {date.day === date.today && <AssistanceIntroduction />}
      {date.day === date.today && <TodayInsights />}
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
          <div className="today-summaries">
            {summaries.map((item) => (
              <Card
                key={item.id}
                title={item.title}
                className={'today-summary today-summary-' + item.color}
                action={
                  <strong className="summary-percent">
                    {data.progress[item.id] ? percent(item) + '%' : '—'}
                  </strong>
                }
              >
                {data.progress[item.id] && (
                  <>
                    <Bar value={percent(item)} color={item.color} />
                    {item.total > 0 && (
                      <p className="summary-caption">
                        {item.completed} of {item.total} done
                      </p>
                    )}
                  </>
                )}
                {item.id === 'tasks' &&
                  (!data.tasks.length ? <Empty>No tasks planned.</Empty> : data.tasks.map(taskRow))}
                {item.id === 'fitness' &&
                  (!workouts.length ? (
                    <Empty>No workouts planned.</Empty>
                  ) : (
                    workouts.map((plan) => (
                      <div className="row summary-entry" data-done={plan.logged} key={plan.id}>
                        <fieldset disabled={training.isPending}>
                          <Toggle
                            label={(plan.logged ? 'Reopen ' : 'Complete ') + plan.title}
                            value={plan.logged}
                            onClick={() => toggleWorkout(plan)}
                          />
                        </fieldset>
                        <Link
                          className="row-title summary-entry-title"
                          to={'/fitness?date=' + date.day + '&record=' + plan.id}
                        >
                          {plan.title}
                        </Link>
                        <small className="meta">
                          {plan.time && <>{plan.time} · </>}
                          {plan.duration} min
                        </small>
                      </div>
                    ))
                  ))}
                {item.id === 'self-care' &&
                  (!data.routines.length ? (
                    <Empty>No routines planned.</Empty>
                  ) : (
                    data.routines.map((occurrence) =>
                      occurrence.kind === 'routine' ? (
                        <div className="row summary-entry" key={occurrence.id}>
                          <span className="schedule-status schedule-routine" aria-hidden="true" />
                          <span className="row-title">{occurrence.title}</span>
                          <small className="meta">
                            {occurrence.steps.filter((step) => step.completed).length}/
                            {occurrence.steps.length} steps
                          </small>
                        </div>
                      ) : (
                        <RuleOccurrenceContent
                          key={occurrence.id}
                          occurrence={occurrence}
                          compact
                        />
                      ),
                    )
                  ))}
                <Link className="summary-open" to={'/' + item.id + '?date=' + date.day}>
                  Open {item.title.toLowerCase()}
                </Link>
              </Card>
            ))}
          </div>
          <div className={'today-columns' + (showRoutines ? '' : ' without-trackers')}>
            <div className="stack today-agenda">
              <Card
                title={formatDate(date.day, { weekday: 'long' }) + ' schedule'}
                className="agenda-card"
                action={showTasks && <Add label="+ Add task" onClick={() => setDraft({})} />}
              >
                {unified.error && (
                  <ErrorNotice
                    error={unified.error}
                    message="Some scheduled activities could not be loaded."
                  />
                )}
                {!schedule.length && !unified.isPending && <Empty>No scheduled activities.</Empty>}
                {schedule.map((item) => {
                  const time =
                    item.kind === 'meal'
                      ? item.slot
                      : (item.time ?? (item.kind === 'event' ? 'All day' : 'Any time'))
                  if ('routine' in item && item.routine) {
                    const steps = item.routine.steps
                    return (
                      <details className="schedule-routine" key={item.key}>
                        <summary className="row schedule-row">
                          <small className="agenda-time">{time}</small>
                          <span
                            className={
                              'schedule-status schedule-routine' + (item.done ? ' is-done' : '')
                            }
                            aria-hidden="true"
                          >
                            {item.done && <Check size={13} />}
                          </span>
                          <span className="row-title">{item.title}</span>
                          <small className="meta">
                            {steps.filter(({ completed }) => completed).length}/{steps.length} steps
                          </small>
                          <ChevronDown size={15} aria-hidden="true" />
                        </summary>
                        <div className="schedule-routine-steps">
                          <RuleOccurrenceSteps occurrence={item.routine} compact />
                        </div>
                      </details>
                    )
                  }
                  const done = 'done' in item && item.done
                  return (
                    <div className="row schedule-row" data-done={done} key={item.key}>
                      <small className="agenda-time">{time}</small>
                      {'toggle' in item && item.toggle ? (
                        <fieldset disabled={item.busy}>
                          <Toggle
                            label={
                              (done ? 'Reopen scheduled ' : 'Complete scheduled ') + item.title
                            }
                            value={done}
                            onClick={item.toggle}
                          />
                        </fieldset>
                      ) : (
                        <span
                          className={'schedule-status schedule-' + item.kind}
                          aria-hidden="true"
                        />
                      )}
                      <span className="row-title">{item.title}</span>
                      {'edit' in item && item.edit && (
                        <button
                          type="button"
                          className="edit"
                          aria-label={'Edit scheduled ' + item.title}
                          onClick={item.edit}
                        >
                          <Pencil size={14} aria-hidden="true" />
                        </button>
                      )}
                      {'href' in item && item.href && (
                        <Link className="edit" to={item.href} aria-label={'Open ' + item.title}>
                          <Pencil size={14} aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  )
                })}
              </Card>
              {showTasks && date.day === date.today && data.backlog.length > 0 && (
                <Card title="Unfinished tasks" className="today-backlog">
                  {data.backlog.map((task) => (
                    <div className="row task-list-row planner-list-row backlog-row" key={task.id}>
                      <fieldset disabled={save.isPending}>
                        <Toggle
                          label={'Complete ' + task.title}
                          value={false}
                          onClick={() => save.mutate(taskToggle(task))}
                        />
                      </fieldset>
                      <span className="row-title">
                        {task.title}
                        <small className="backlog-date">
                          {task.scheduledDate && (
                            <span>
                              {formatDate(task.scheduledDate, { day: 'numeric', month: 'short' })}
                              {task.scheduledTime && ' · ' + task.scheduledTime}
                            </span>
                          )}
                          {task.deadline && (
                            <span className={task.overdue ? 'danger' : undefined}>
                              {task.scheduledDate && ' · '}
                              {task.overdue ? 'Overdue ' : 'Due '}
                              {formatDate(task.deadline, { day: 'numeric', month: 'short' })}
                            </span>
                          )}
                        </small>
                      </span>
                      <div className="backlog-actions">
                        {task.scheduledDate !== date.day && (
                          <button
                            className="pill backlog-move"
                            type="button"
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
                            Move to today
                          </button>
                        )}
                        <button
                          type="button"
                          className="edit"
                          aria-label={'Edit ' + task.title}
                          onClick={() => setDraft({ id: task.id })}
                        >
                          <Pencil size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </Card>
              )}
            </div>
            {showRoutines && (
              <div id="trackers" className="today-trackers">
                <Card title="Trackers">
                  <CheckInTrackers key={date.day} day={date.day} checkIn={checkIn ?? null} />
                </Card>
              </div>
            )}
            <div className="stack today-updates">
              {showEvents && (
                <Card
                  title="Coming up"
                  action={
                    <Link
                      className="coming-calendar pill"
                      to={calendarDayHref(date.day, holidaySetting)}
                    >
                      <CalendarDays size={15} aria-hidden="true" /> Calendar
                    </Link>
                  }
                >
                  {!comingUp.length && <Empty>No events or holidays coming up.</Empty>}
                  <div className="coming-up-list">
                    {comingUp.map((entry) => (
                      <div className="row upcoming-row" key={entry.key}>
                        <span
                          className={
                            'schedule-status ' +
                            (entry.holiday ? 'schedule-holiday' : 'schedule-event')
                          }
                          aria-hidden="true"
                        />
                        <Link className="row-title scheduled-link" to={entry.href}>
                          {entry.title}
                        </Link>
                        <small className="meta">
                          {formatDate(entry.date, { day: 'numeric', month: 'short' })}
                        </small>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
              <TodayReminders day={date.day} enabled={permitted} />
              {showHabits && (
                <Card
                  title="Habits"
                  action={
                    <Link className="summary-open" to={'/rules?date=' + date.day}>
                      Open habits
                    </Link>
                  }
                >
                  {!data.habits.length && <Empty>No habits planned.</Empty>}
                  {data.habits.map((item) => (
                    <RuleOccurrenceContent key={item.id} occurrence={item} compact />
                  ))}
                </Card>
              )}
            </div>
          </div>
          {data.truncated && (
            <p className="muted">Showing the first results. Open a module to see more.</p>
          )}
        </>
      )}
      {draft && <DashboardEditor draft={draft} day={date.day} close={() => setDraft(undefined)} />}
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
