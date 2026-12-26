import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { fmt, shift, short } from '../../shared/planner/model'
import {
  datesInWeek,
  PlannerWeek,
  usePlannerDate,
  usePlannerRecordLink,
} from '../../shared/planner/planner-date'
import { Add, Card, Empty, Segment } from '../../shared/ui/planner-ui'
import { QuickTaskForm } from './quick-task-form'
import { TaskEditor } from './task-editor'
import { TaskRow } from './task-row'
import { taskToggle } from './task-api'
import type { Task, TaskPage } from './task-api'

export function Tasks() {
  const calendar = usePlannerDate()
  const { day, today, firstDay } = calendar
  const [viewParams, setViewParams] = useSearchParams()
  const requestedView = viewParams.get('view')
  const view = requestedView === 'all' ? 'All' : requestedView === 'week' ? 'Week' : 'Day'
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('schedule')
  const [offset, setOffset] = useState(0)
  const link = usePlannerRecordLink()
  const [editor, edit] = useState<string | null>(null)
  const [occurrenceDate, setOccurrenceDate] = useState<string>()
  const editorId = link.recordId ?? editor
  function openTask(task: Task): void {
    edit(task.id)
    setOccurrenceDate(task.occurrenceDate)
  }
  function closeTask(): void {
    edit(null)
    setOccurrenceDate(undefined)
    link.clear()
  }
  const days = view === 'Week' ? datesInWeek(day, firstDay) : [day]
  const from = days[0]
  const to = shift(days[days.length - 1], 1)
  const params = new URLSearchParams({ sort, offset: String(offset) })
  if (view !== 'All') {
    params.set('from', from)
    params.set('to', shift(to, 7))
    params.set('carryForward', from)
  }
  if (status) params.set('status', status)
  const tasks = usePlannerQuery<TaskPage>('tasks', '/tasks?' + params)
  const selected = usePlannerQuery<Task>(
    'tasks',
    '/tasks/' + editorId,
    Boolean(editorId && editorId !== 'new'),
  )
  const write = usePlannerWrite('tasks')
  const items = tasks.data?.items ?? []
  const effectiveDate = (task: Task) => task.scheduledDate ?? task.deadline ?? ''
  const carriedOver = usePlannerQuery<Task[]>('tasks', '/tasks/carry-over', view !== 'All')
  const carry = carriedOver.data ?? []
  const upcoming = items.filter((task) => effectiveDate(task) >= to)
  const row = (task: Task) => (
    <TaskRow
      key={task.id + (task.occurrenceDate ?? '')}
      task={task}
      disabled={write.isPending}
      onEdit={() => openTask(task)}
      onToggle={() => write.mutate(taskToggle(task))}
      onSkip={
        task.occurrenceDate
          ? () =>
              write.mutate({
                path: '/tasks/' + task.id + '/occurrences/' + task.occurrenceDate,
                method: 'PUT',
                body: { state: 'skipped' },
              })
          : undefined
      }
    />
  )
  return (
    <>
      <div className="pagehead">
        <h1>Tasks</h1>
        <Segment
          values={['Day', 'Week', 'All']}
          value={view}
          onChange={(value) => {
            setOffset(0)
            setViewParams((current) => {
              const next = new URLSearchParams(current)
              if (value === 'Day') next.delete('view')
              else next.set('view', value.toLowerCase())
              return next
            })
          }}
        />
        <span className="subtle-add">
          <Add label="Open task editor" onClick={() => edit('new')} />
        </span>
      </div>
      {view !== 'All' && (
        <PlannerWeek
          {...calendar}
          setDay={(date) => {
            setOffset(0)
            calendar.setDay(date)
          }}
        />
      )}
      {write.error && <ErrorNotice error={write.error} />}
      {tasks.data && tasks.error && <ErrorNotice error={tasks.error} />}
      {tasks.data?.truncated && (
        <p role="status" className="meta">
          Some repeating tasks were omitted. Try a shorter date range.
        </p>
      )}
      {tasks.isPending ? (
        <Loading label="Loading tasks…" />
      ) : !tasks.data ? (
        <RequestFailure error={tasks.error} retry={() => void tasks.refetch()} />
      ) : (
        <div className="split planner-wide-left">
          <Card
            className="task-card"
            title={view === 'All' ? 'All tasks' : view === 'Day' ? 'Daily agenda' : 'Weekly agenda'}
            action={
              <div className="planner-heading-actions">
                <details className="planner-filter-menu">
                  <summary
                    className="round planner-quiet-icon"
                    aria-label="More task filters"
                    title="More task filters"
                  >
                    <SlidersHorizontal size={16} aria-hidden="true" />
                  </summary>
                  <div className="planner-filter-options">
                    <select
                      aria-label="Filter tasks by status"
                      value={status}
                      onChange={(event) => {
                        setOffset(0)
                        setStatus(event.target.value)
                      }}
                    >
                      <option value="">All statuses</option>
                      <option value="open">Open</option>
                      <option value="completed">Completed</option>
                    </select>
                    <select
                      aria-label="Sort tasks"
                      value={sort}
                      onChange={(event) => {
                        setOffset(0)
                        setSort(event.target.value)
                      }}
                    >
                      <option value="schedule">Scheduled date</option>
                      <option value="deadline">Deadline</option>
                    </select>
                  </div>
                </details>
              </div>
            }
          >
            {view === 'Day' && <QuickTaskForm key={day} day={day} />}
            {view === 'All' ? (
              items.length ? (
                items.map(row)
              ) : (
                <Empty>No tasks yet.</Empty>
              )
            ) : (
              days.map((date) => {
                const list = items.filter((task) => effectiveDate(task) === date)
                return (
                  <section key={date} className="day-group">
                    {view === 'Week' && (
                      <h3>{fmt(date, { weekday: 'long', day: 'numeric', month: 'short' })}</h3>
                    )}
                    {list.length ? list.map(row) : <Empty>No tasks planned.</Empty>}
                  </section>
                )
              })
            )}
            {(offset > 0 || tasks.data.nextOffset !== null) && (
              <div className="form-actions">
                <button
                  className="pill"
                  disabled={offset === 0 || tasks.isFetching}
                  onClick={() => setOffset(Math.max(0, offset - 50))}
                >
                  Previous tasks
                </button>
                <button
                  className="pill"
                  disabled={tasks.data.nextOffset === null || tasks.isFetching}
                  onClick={() => setOffset(tasks.data.nextOffset ?? offset)}
                >
                  More tasks
                </button>
              </div>
            )}
          </Card>
          <div className="stack">
            {view !== 'All' && (
              <>
                <Card
                  className="task-card"
                  title="Carried over"
                  action={
                    carry.length ? (
                      <button
                        type="button"
                        className="pill"
                        disabled={write.isPending}
                        onClick={() =>
                          write.mutate(
                            { path: '/tasks/carry-over/today', method: 'PATCH' },
                            { onSuccess: () => calendar.setDay(today) },
                          )
                        }
                      >
                        Move all to today
                      </button>
                    ) : undefined
                  }
                >
                  {carriedOver.error && <ErrorNotice error={carriedOver.error} />}
                  {carriedOver.isPending && <Loading label="Loading carried-over tasks…" />}
                  {carry.length
                    ? carry.map((task) => (
                        <div className="row" key={task.id + (task.occurrenceDate ?? '')}>
                          <span className="row-title">
                            {task.title}
                            <small>
                              {short(effectiveDate(task))}
                              {task.overdue ? ' · Overdue' : ''}
                            </small>
                          </span>
                          <button
                            className="pill"
                            disabled={write.isPending}
                            onClick={() =>
                              write.mutate(
                                {
                                  path: '/tasks/' + task.id + '/schedule',
                                  method: 'PATCH',
                                  body: { date: today },
                                },
                                { onSuccess: () => calendar.setDay(today) },
                              )
                            }
                          >
                            Today
                          </button>
                        </div>
                      ))
                    : !carriedOver.isPending &&
                      !carriedOver.error && <Empty>No unfinished tasks to carry over.</Empty>}
                </Card>
                <Card className="task-card" title="Next 7 days">
                  {upcoming.length ? (
                    upcoming.map((task) => (
                      <div className="row" key={task.id + (task.occurrenceDate ?? '')}>
                        <button type="button" className="row-title" onClick={() => openTask(task)}>
                          {task.title}
                        </button>
                        <small>{short(effectiveDate(task))}</small>
                      </div>
                    ))
                  ) : (
                    <Empty>No upcoming tasks.</Empty>
                  )}
                </Card>
              </>
            )}
          </div>
        </div>
      )}
      {editor === 'new' && <TaskEditor day={day || today} close={closeTask} />}
      {editorId &&
        editorId !== 'new' &&
        (selected.data?.id === editorId ? (
          <TaskEditor
            key={editorId}
            task={selected.data}
            occurrenceDate={link.recordId ? day : occurrenceDate}
            day={day}
            close={closeTask}
          />
        ) : selected.isError ? (
          <RequestFailure error={selected.error} retry={() => void selected.refetch()} />
        ) : (
          <Loading label="Loading task…" />
        ))}
    </>
  )
}
