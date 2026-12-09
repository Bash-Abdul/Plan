import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ErrorNotice } from '../../app/feedback'
import { usePlannerWrite } from '../../shared/api/planner-queries'
import { readRepeat, RecurrenceFields } from '../../shared/planner/recurrence-fields'
import { Empty, Modal, Toggle } from '../../shared/ui/planner-ui'
import { priorities } from './task-api'
import type { Task, TaskCategory } from './task-api'

export function TaskEditor({
  task,
  day,
  categories,
  close,
}: {
  task?: Task
  day: string
  categories: TaskCategory[]
  close: () => void
}) {
  const save = usePlannerWrite('tasks')
  const submitting = useRef(false)
  const [confirm, setConfirm] = useState(false)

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
          priority: value('priority'),
          scheduledDate: value('scheduledDate') || null,
          scheduledTime: value('scheduledTime') || null,
          deadline: value('deadline') || null,
          categoryId: value('category') || null,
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
    <Modal title={task ? 'Edit task' : 'Add task'} onClose={close}>
      <form className="form" onSubmit={(event) => void submit(event)}>
        <fieldset className="form" disabled={save.isPending || task?.retired}>
          <label>
            Name
            <input name="title" autoFocus required maxLength={120} defaultValue={task?.title} />
          </label>
          <label>
            Notes
            <textarea
              name="description"
              maxLength={4000}
              rows={2}
              defaultValue={task?.description ?? ''}
            />
          </label>
          <div className="fields">
            <label>
              Scheduled date
              <input
                name="scheduledDate"
                type="date"
                defaultValue={task ? (task.scheduledDate ?? '') : day}
              />
            </label>
            <label>
              Time
              <input name="scheduledTime" type="time" defaultValue={task?.scheduledTime ?? ''} />
            </label>
            <label>
              Deadline
              <input name="deadline" type="date" defaultValue={task?.deadline ?? ''} />
            </label>
            <label>
              Priority
              <select name="priority" defaultValue={task?.priority ?? 'medium'}>
                {priorities.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority[0].toUpperCase() + priority.slice(1)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Category
            <select name="category" defaultValue={task?.category?.id ?? ''}>
              <option value="">Uncategorised</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <RecurrenceFields initial={task?.repeat} existingSeries={Boolean(task?.seriesId)} />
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
      {task && !task.retired && <TaskChecklist task={task} />}
    </Modal>
  )
}

function TaskChecklist({ task }: { task: Task }) {
  const save = usePlannerWrite('tasks')
  const [title, setTitle] = useState('')
  const path = '/tasks/' + task.id + '/subtasks'
  return (
    <section className="section-gap">
      <h3>Checklist</h3>
      <fieldset disabled={save.isPending}>
        {!task.subtasks.length && <Empty>No checklist items.</Empty>}
        {task.subtasks.map((item) => (
          <div className="row" key={item.id}>
            <Toggle
              value={Boolean(item.completedAt)}
              label={item.title}
              onClick={() =>
                save.mutate({
                  path: path + '/' + item.id + '/completion',
                  method: 'PUT',
                  body: { completed: !item.completedAt },
                })
              }
            />
            <span className="row-title">{item.title}</span>
            <button
              type="button"
              className="pill"
              aria-label={'Remove ' + item.title}
              onClick={() => save.mutate({ path: path + '/' + item.id, method: 'DELETE' })}
            >
              Remove
            </button>
          </div>
        ))}
        <form
          className="select-row"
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
            value={title}
            maxLength={120}
            required
            onChange={(event) => setTitle(event.target.value)}
          />
          <button type="submit" className="pill">
            Add item
          </button>
        </form>
      </fieldset>
      {save.error && <ErrorNotice error={save.error} />}
    </section>
  )
}
