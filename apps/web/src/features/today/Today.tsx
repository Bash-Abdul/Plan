import { useState } from 'react'
import { Sun } from 'lucide-react'
import { Link } from 'react-router'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import dayfoldMascot from '../../assets/dayfold-mascot.png'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { fmt, short } from '../../shared/planner/model'
import { PlannerWeek, usePlannerDate } from '../../shared/planner/planner-date'
import { Add, Bar, Card, Empty } from '../../shared/ui/planner-ui'
import { eventTime } from '../calendar/calendar-api'
import type { CalendarEvent } from '../calendar/calendar-api'
import { EventEditor } from '../calendar/event-editor'
import type { RuleOccurrence } from '../rules/rule-api'
import { RuleOccurrenceContent } from '../rules/rule-occurrence'
import { taskToggle } from '../tasks/task-api'
import type { Task, TaskCategory } from '../tasks/task-api'
import { TaskEditor } from '../tasks/task-editor'
import { TaskRow } from '../tasks/task-row'
import { useModules } from '../workspace/workspace-api'
import { useWorkspace } from '../workspace/workspace-context'
import './today.css'

const sections = {
  tasks: { title: 'Tasks', color: 'amber' },
  calendar: { title: 'Calendar', color: 'sky' },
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
  enabled: Section[]
  tasks: Task[]
  backlog: Task[]
  events: CalendarEvent[]
  upcoming: CalendarEvent[]
  routines: RuleOccurrence[]
  habits: RuleOccurrence[]
  progress: Partial<Record<Section, Progress>>
  truncated: boolean
}

type Draft = { kind: 'task'; id?: string } | { kind: 'event'; occurrence?: CalendarEvent }

const percent = ({ completed, total }: Progress) =>
  total ? Math.round((100 * completed) / total) : 0
const noProgress: Progress = { completed: 0, total: 0 }

export function Today() {
  const date = usePlannerDate()
  const { account, preferences } = useWorkspace()
  const modules = useModules(account.id).data?.modules ?? []
  const [draft, setDraft] = useState<Draft>()
  const query = usePlannerQuery<Dashboard>('today', '/today?date=' + date.day)
  const save = usePlannerWrite('tasks')
  const permitted = new Set(modules.filter((entry) => entry.enabled).map((entry) => entry.moduleId))
  const data = query.data?.date === date.day && !query.isPlaceholderData ? query.data : undefined
  const enabled = data?.enabled.filter((id) => permitted.has(id)) ?? []
  const status = enabled.map((id) => ({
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
  const showRoutines = enabled.includes('self-care')
  const showHabits = enabled.includes('rules')
  const schedule = [
    ...(showTasks
      ? (data?.tasks ?? [])
          .filter((task) => task.scheduledDate === date.day)
          .map((task) => ({
            key: 'task-' + task.id,
            title: task.title,
            time: task.scheduledTime,
            kind: 'task' as const,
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
        }))
      : []),
    ...(showRoutines ? (data?.routines ?? []) : [])
      .concat(showHabits ? (data?.habits ?? []) : [])
      .map((item) => ({
        key: 'rule-' + item.id,
        title: item.title,
        time: item.time,
        kind: item.kind,
      })),
  ].sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'))

  function taskRow(task: Task) {
    return (
      <TaskRow
        key={task.id + (task.occurrenceDate ?? '')}
        task={task}
        disabled={save.isPending}
        onToggle={() => save.mutate(taskToggle(task))}
        onEdit={() => setDraft({ kind: 'task', id: task.id })}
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
          <h1>{fmt(date.day, { weekday: 'long' })}</h1>
          <time dateTime={date.day}>
            {fmt(date.day, { day: 'numeric', month: 'long', year: 'numeric' })}
          </time>
          {showTasks && (
            <button
              className="pill primary add-to-day"
              type="button"
              onClick={() => setDraft({ kind: 'task' })}
            >
              + Add task
            </button>
          )}
        </div>
        <img className="today-mascot" src={dayfoldMascot} width={184} height={184} alt="" />
        <div className="today-progress" aria-live="polite">
          <h2>Daily progress</h2>
          {data &&
            (overall.total ? (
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
      {query.isFetching && !data && <Loading label="Loading your day…" />}
      {query.error &&
        (data ? (
          <ErrorNotice error={query.error} />
        ) : (
          <RequestFailure error={query.error} retry={() => void query.refetch()} />
        ))}
      {save.error && <ErrorNotice error={save.error} />}
      {data && (
        <>
          <div className="today-summaries">
            {status.map((item) => (
              <Card
                key={item.id}
                title={item.title}
                className={'today-summary today-summary-' + item.color}
                action={
                  <Link className="pill" to={'/' + item.id + '?date=' + date.day}>
                    Open {item.title.toLowerCase()}
                  </Link>
                }
              >
                {item.total > 0 && (
                  <>
                    <Bar value={percent(item)} color={item.color} />
                    <p className="muted">
                      {item.completed} of {item.total} done
                    </p>
                  </>
                )}
                {item.id === 'tasks' &&
                  (!data.tasks.length ? <Empty>No tasks planned.</Empty> : data.tasks.map(taskRow))}
                {item.id === 'calendar' &&
                  (!data.events.length ? (
                    <Empty>No events planned.</Empty>
                  ) : (
                    data.events.map((event) => (
                      <div className="row" key={event.id + event.occurrenceDate}>
                        <button
                          type="button"
                          className="pill"
                          onClick={() => setDraft({ kind: 'event', occurrence: event })}
                        >
                          {event.title}
                        </button>
                        <small className="meta">{eventTime(event, preferences.timezone)}</small>
                      </div>
                    ))
                  ))}
                {item.id === 'self-care' &&
                  (!data.routines.length ? (
                    <Empty>No routines planned.</Empty>
                  ) : (
                    data.routines.map((item) => (
                      <RuleOccurrenceContent key={item.id} occurrence={item} />
                    ))
                  ))}
                {item.id === 'rules' &&
                  (!data.habits.length ? (
                    <Empty>No habits planned.</Empty>
                  ) : (
                    data.habits.map((item) => (
                      <RuleOccurrenceContent key={item.id} occurrence={item} />
                    ))
                  ))}
              </Card>
            ))}
          </div>
          <div className="today-columns">
            <Card
              title={fmt(date.day, { weekday: 'long' }) + ' schedule'}
              className="agenda-card"
              action={
                showEvents ? (
                  <Add label="Add event" onClick={() => setDraft({ kind: 'event' })} />
                ) : undefined
              }
            >
              {!schedule.length && <Empty>No scheduled activities.</Empty>}
              {schedule.map((item) => (
                <div className="row" key={item.key}>
                  <small className="agenda-time">
                    {item.time ?? (item.kind === 'event' ? 'All day' : 'Any time')}
                  </small>
                  <span className="row-title">{item.title}</span>
                </div>
              ))}
            </Card>
            {showTasks && date.day === date.today && (
              <Card title="Unfinished tasks">
                {!data.backlog.length && <Empty>No overdue or earlier scheduled tasks.</Empty>}
                {data.backlog.map((task) => (
                  <div key={task.id}>
                    {taskRow(task)}
                    {task.scheduledDate !== date.day && (
                      <button
                        className="pill"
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
                  </div>
                ))}
              </Card>
            )}
            <div className="stack today-updates">
              {showEvents && (
                <Card title="Coming up">
                  {!data.upcoming.length && (
                    <Empty>No upcoming events in the next seven days.</Empty>
                  )}
                  {data.upcoming.map((event) => (
                    <div className="row" key={event.id + event.occurrenceDate}>
                      <button
                        type="button"
                        className="pill"
                        onClick={() => setDraft({ kind: 'event', occurrence: event })}
                      >
                        {event.title}
                      </button>
                      <small className="meta">{short(event.displayStart)}</small>
                    </div>
                  ))}
                </Card>
              )}
              <Card title="Reminders">
                <Empty>Reminders are unavailable in this release.</Empty>
              </Card>
            </div>
          </div>
          {data.truncated && (
            <p className="muted">
              This view and its progress totals cover the first results. Open a module to see more.
            </p>
          )}
        </>
      )}
      {draft && <DashboardEditor draft={draft} day={date.day} close={() => setDraft(undefined)} />}
    </div>
  )
}

function DashboardEditor({ draft, day, close }: { draft: Draft; day: string; close: () => void }) {
  const task = usePlannerQuery<Task>(
    'tasks',
    '/tasks/' + (draft.kind === 'task' ? draft.id : ''),
    draft.kind === 'task' && Boolean(draft.id),
  )
  const categories = usePlannerQuery<TaskCategory[]>(
    'tasks',
    '/tasks/categories',
    draft.kind === 'task',
  )
  const event = usePlannerQuery<CalendarEvent>(
    'calendar',
    '/calendar/events/' + (draft.kind === 'event' ? draft.occurrence?.id : ''),
    draft.kind === 'event' && Boolean(draft.occurrence),
  )
  if (draft.kind === 'task') {
    if (categories.isPending || (draft.id && task.isPending))
      return <Loading label="Loading task…" />
    if (categories.error || (draft.id && task.error))
      return (
        <RequestFailure
          error={categories.error ?? task.error}
          retry={() => {
            void categories.refetch()
            if (draft.id) void task.refetch()
          }}
        />
      )
    return (
      <TaskEditor
        task={draft.id ? task.data : undefined}
        categories={categories.data ?? []}
        day={day}
        close={close}
      />
    )
  }
  if (draft.occurrence && event.isPending) return <Loading label="Loading event…" />
  if (draft.occurrence && event.error)
    return <RequestFailure error={event.error} retry={() => void event.refetch()} />
  return (
    <EventEditor
      event={draft.occurrence ? event.data : undefined}
      occurrence={draft.occurrence}
      day={day}
      close={close}
    />
  )
}
