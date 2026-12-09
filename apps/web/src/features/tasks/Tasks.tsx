import { useState } from 'react'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { fmt, shift, short } from '../../shared/planner/model'
import { datesInWeek, PlannerWeek, usePlannerDate } from '../../shared/planner/planner-date'
import { Card, Empty, Segment } from '../../shared/ui/planner-ui'
import { TaskEditor } from './task-editor'
import { TaskRow } from './task-row'
import { taskToggle } from './task-api'
import type { Task, TaskCategory, TaskPage } from './task-api'

function CategoryManager({ categories }: { categories: TaskCategory[] }) {
  const save = usePlannerWrite('tasks')
  const [name, setName] = useState('')
  const [remove, setRemove] = useState<string | null>(null)
  return (
    <details>
      <summary>Manage categories</summary>
      <fieldset disabled={save.isPending}>
        <form
          className="select-row"
          onSubmit={(event) => {
            event.preventDefault()
            if (!name.trim() || save.isPending) return
            save.mutate(
              { path: '/tasks/categories', method: 'POST', body: { name } },
              { onSuccess: () => setName('') },
            )
          }}
        >
          <input
            aria-label="New category name"
            required
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <button className="pill" type="submit">
            Add category
          </button>
        </form>
        {categories.map((category) => (
          <div className="row" key={category.id}>
            <span className="row-title">{category.name}</span>
            <button
              className="pill"
              type="button"
              onClick={() => {
                if (remove !== category.id) {
                  setRemove(category.id)
                  return
                }
                save.mutate(
                  { path: '/tasks/categories/' + category.id, method: 'DELETE' },
                  { onSuccess: () => setRemove(null) },
                )
              }}
            >
              {remove === category.id ? 'Confirm removal' : 'Remove ' + category.name}
            </button>
          </div>
        ))}
      </fieldset>
      {save.error && <ErrorNotice error={save.error} />}
    </details>
  )
}

export function Tasks() {
  const calendar = usePlannerDate()
  const { day, today, firstDay } = calendar
  const [view, setView] = useState<'Day' | 'Week' | 'All'>('Day')
  const [filter, setFilter] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('schedule')
  const [offset, setOffset] = useState(0)
  const [editor, edit] = useState<string | null>(null)
  const days = view === 'Week' ? datesInWeek(day, firstDay) : [day]
  const from = days[0]
  const to = shift(days[days.length - 1], 1)
  const params = new URLSearchParams({ sort, offset: String(offset) })
  if (view !== 'All') {
    params.set('from', from)
    params.set('to', shift(to, 7))
    params.set('carryForward', from)
  }
  if (filter) params.set('categoryId', filter)
  if (status) params.set('status', status)
  const tasks = usePlannerQuery<TaskPage>('tasks', '/tasks?' + params)
  const categories = usePlannerQuery<TaskCategory[]>('tasks', '/tasks/categories')
  const selected = usePlannerQuery<Task>(
    'tasks',
    '/tasks/' + editor,
    Boolean(editor && editor !== 'new'),
  )
  const write = usePlannerWrite('tasks')
  const items = tasks.data?.items ?? []
  const effectiveDate = (task: Task) => task.scheduledDate ?? task.deadline ?? ''
  const carry = items.filter(
    (task) =>
      !task.seriesId && !task.completedAt && effectiveDate(task) && effectiveDate(task) < from,
  )
  const upcoming = items.filter((task) => effectiveDate(task) >= to)
  const row = (task: Task) => (
    <TaskRow
      key={task.id + (task.occurrenceDate ?? '')}
      task={task}
      disabled={write.isPending}
      onEdit={() => edit(task.id)}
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
            setView(value)
          }}
        />
        <button className="pill primary" onClick={() => edit('new')}>
          + Add task
        </button>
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
      <div className="section-toolbar planner-filters">
        <select
          aria-label="Filter tasks by category"
          value={filter}
          onChange={(event) => {
            setOffset(0)
            setFilter(event.target.value)
          }}
        >
          <option value="">All categories</option>
          {categories.data?.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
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
      {write.error && <ErrorNotice error={write.error} />}
      {tasks.data && tasks.error && <ErrorNotice error={tasks.error} />}
      {tasks.data?.truncated && (
        <p role="status" className="meta">
          Some repeating tasks were omitted. Narrow the range or category.
        </p>
      )}
      {tasks.isPending ? (
        <Loading label="Loading tasks…" />
      ) : !tasks.data ? (
        <RequestFailure error={tasks.error} retry={() => void tasks.refetch()} />
      ) : (
        <div className="split">
          <Card
            title={view === 'All' ? 'All tasks' : view === 'Day' ? 'Daily agenda' : 'Weekly agenda'}
          >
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
                <Card title="Carried over">
                  {carry.length ? (
                    carry.map((task) => (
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
                            write.mutate({
                              path: '/tasks/' + task.id + '/schedule',
                              method: 'PATCH',
                              body: { date: day },
                            })
                          }
                        >
                          Move here
                        </button>
                      </div>
                    ))
                  ) : (
                    <Empty>No unfinished tasks to carry over.</Empty>
                  )}
                </Card>
                <Card title="Next 7 days">
                  {upcoming.length ? (
                    upcoming.map((task) => (
                      <div className="row" key={task.id + (task.occurrenceDate ?? '')}>
                        <button type="button" className="row-title" onClick={() => edit(task.id)}>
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
            <Card>
              {categories.isError ? (
                <RequestFailure error={categories.error} retry={() => void categories.refetch()} />
              ) : (
                <CategoryManager categories={categories.data ?? []} />
              )}
            </Card>
          </div>
        </div>
      )}
      {editor === 'new' && (
        <TaskEditor
          day={day || today}
          categories={categories.data ?? []}
          close={() => edit(null)}
        />
      )}
      {editor &&
        editor !== 'new' &&
        (selected.data?.id === editor ? (
          <TaskEditor
            key={editor}
            task={selected.data}
            day={day}
            categories={categories.data ?? []}
            close={() => edit(null)}
          />
        ) : selected.isError ? (
          <RequestFailure error={selected.error} retry={() => void selected.refetch()} />
        ) : (
          <Loading label="Loading task…" />
        ))}
    </>
  )
}
