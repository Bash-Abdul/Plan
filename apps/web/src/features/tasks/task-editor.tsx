import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { readRepeat, RecurrenceFields } from '../../shared/planner/recurrence-fields'
import { Empty, Modal, Toggle } from '../../shared/ui/planner-ui'
import { ReminderEditor } from '../reminders/reminder-editor'
import type { Subtask, Task } from './task-api'

import { PriorityChoices } from './priority-choices'

export function TaskEditor({
  task,
  occurrenceDate,
  defaultCategory,
  day,
  close,
}: {
  task?: Task
  occurrenceDate?: string
  defaultCategory?: string
  day: string
  close: () => void
}) {
  const save = usePlannerWrite('tasks')
  const submitting = useRef(false)
  const [confirm, setConfirm] = useState(false)
  const [priority, setPriority] = useState<Task['priority']>(task?.priority ?? 'medium')
  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    const form = new FormData(event.currentTarget)
    const value = (key: string) => String(form.get(key) ?? '').trim()
    try {
      await save.mutateAsync({
        path: task ? '/tasks/' + task.id : '/tasks',
        method: task ? 'PUT' : 'POST',
        body: {
          repeat: readRepeat(form),
          title: value('title'),
          description: value('description') || null,
          priority,
          scheduledDate: value('scheduledDate') || null,
          scheduledTime: value('scheduledTime') || null,
          deadline: value('deadline') || null,
          ...(task || !defaultCategory
            ? { categoryId: task?.category?.id ?? null }
            : { categoryName: defaultCategory }),
        },
      })
      close()
    } catch {
      // Keep the form available for correction.
    } finally {
      submitting.current = false
    }
  }

  return (
    <Modal title={task ? 'Edit task' : 'Add task'} onClose={close} className="quick-editor">
      <form className="form" onSubmit={(event) => void submit(event)}>
        <fieldset className="form" disabled={save.isPending || task?.retired}>
          <label>
            Name
            <input
              name="title"
              autoFocus
              required
              maxLength={120}
              placeholder="Enter task name"
              defaultValue={task?.title}
            />
          </label>
          <div className="fields">
            <label>
              Date
              <input
                name="scheduledDate"
                type="date"
                defaultValue={task ? (task.scheduledDate ?? '') : day}
              />
            </label>
            <label>
              <span>
                Time <small className="muted">optional</small>
              </span>
              <input name="scheduledTime" type="time" defaultValue={task?.scheduledTime ?? ''} />
            </label>
          </div>
          <div className="form">
            <span className="form-field-title">Priority</span>
            <PriorityChoices value={priority} onChange={setPriority} />
          </div>
          <div className="form task-plan-fields">
            <label>
              Deadline
              <input name="deadline" type="date" defaultValue={task?.deadline ?? ''} />
            </label>
            <RecurrenceFields initial={task?.repeat} existingSeries={Boolean(task?.seriesId)} />
          </div>
          <label>
            Notes
            <textarea
              name="description"
              maxLength={4000}
              rows={2}
              placeholder="Add a note"
              defaultValue={task?.description ?? ''}
            />
          </label>
          <div className="form-actions">
            {task && (
              <button
                type="button"
                className="pill danger"
                onClick={() => {
                  if (!confirm) {
                    setConfirm(true)
                    return
                  }
                  save.mutate({ path: '/tasks/' + task.id, method: 'DELETE' }, { onSuccess: close })
                }}
              >
                {confirm ? 'Confirm deletion' : 'Delete task'}
              </button>
            )}
            <button className="pill primary">
              {save.isPending ? 'Saving…' : task ? 'Save task' : 'Add task'}
            </button>
          </div>
        </fieldset>
        {save.error && <ErrorNotice error={save.error} />}
      </form>
      {task && !task.retired && (
        <ReminderEditor
          source="task"
          sourceId={task.id}
          repeating={Boolean(task.seriesId)}
          occurrenceDate={occurrenceDate}
          defaultMode={task.scheduledTime ? 'offset' : 'time'}
        />
      )}
      {task && <TaskChecklist task={task} occurrenceDate={occurrenceDate} />}
    </Modal>
  )
}

function TaskChecklist({ task, occurrenceDate }: { task: Task; occurrenceDate?: string }) {
  const save = usePlannerWrite('tasks')
  const [title, setTitle] = useState('')
  const base = '/tasks/' + task.id
  const path = base + '/subtasks'
  const datedPath =
    occurrenceDate && task.seriesId ? base + '/occurrences/' + occurrenceDate + '/subtasks' : null
  const dated = usePlannerQuery<Subtask[]>('tasks', datedPath ?? path, Boolean(datedPath))
  const items = datedPath ? (dated.data ?? []) : task.subtasks
  const canCheck = !task.seriesId || Boolean(datedPath)
  const label = datedPath ? 'Checklist for ' + occurrenceDate : 'Checklist'
  return (
    <section className="editor-section stack" aria-label={label}>
      <h3>{label}</h3>
      {task.seriesId && !datedPath && (
        <p className="muted">Open a scheduled occurrence to check off items.</p>
      )}
      {datedPath && dated.isPending && <Loading label="Loading checklist…" />}
      {datedPath && dated.error && (
        <RequestFailure error={dated.error} retry={() => void dated.refetch()} />
      )}
      <fieldset disabled={save.isPending}>
        {task.retired && !items.length && (!datedPath || dated.data) && (
          <Empty>No checklist items.</Empty>
        )}
        {items.map((item) => (
          <div className="row" key={item.id}>
            {canCheck && (
              <Toggle
                value={Boolean(item.completedAt)}
                label={item.title}
                onClick={() =>
                  save.mutate({
                    path: (datedPath ?? path) + '/' + item.id + '/completion',
                    method: 'PUT',
                    body: { completed: !item.completedAt },
                  })
                }
              />
            )}
            <span className="row-title">{item.title}</span>
            {!task.retired && (
              <button
                type="button"
                className="pill"
                aria-label={'Remove ' + item.title}
                onClick={() => save.mutate({ path: path + '/' + item.id, method: 'DELETE' })}
              >
                Remove
              </button>
            )}
          </div>
        ))}
        {!task.retired && (
          <form
            className="checklist-input"
            onSubmit={(event) => {
              event.preventDefault()
              if (!title.trim() || save.isPending) return
              save.mutate(
                { path, method: 'POST', body: { title } },
                { onSuccess: () => setTitle('') },
              )
            }}
          >
            <input
              aria-label="New checklist item"
              placeholder="Add a checklist item"
              value={title}
              maxLength={120}
              required
              onChange={(event) => setTitle(event.target.value)}
            />
            <button type="submit" className="pill">
              Add item
            </button>
          </form>
        )}
      </fieldset>
      {save.error && <ErrorNotice error={save.error} />}
    </section>
  )
}
