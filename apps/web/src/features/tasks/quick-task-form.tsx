import { useState } from 'react'
import type { FormEvent } from 'react'
import { ErrorNotice } from '../../app/feedback'
import { usePlannerWrite } from '../../shared/api/planner-queries'

import { PriorityChoices } from './priority-choices'
import type { Task } from './task-api'

export function QuickTaskForm({ day }: { day: string }) {
  const save = usePlannerWrite('tasks')
  const [priority, setPriority] = useState<Task['priority']>('medium')

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (save.isPending) return
    const form = event.currentTarget
    const fields = new FormData(form)
    const time = String(fields.get('time') ?? '').trim()
    const [hour, minute] = time.split(':').map(Number)
    const hour24 = (hour % 12) + (fields.get('period') === 'PM' ? 12 : 0)
    save.mutate(
      {
        path: '/tasks',
        method: 'POST',
        body: {
          title: String(fields.get('title') ?? '').trim(),
          scheduledDate: day,
          scheduledTime: time
            ? String(hour24).padStart(2, '0') + ':' + String(minute).padStart(2, '0')
            : null,
          priority,
        },
      },
      {
        onSuccess: () => {
          form.reset()
          setPriority('medium')
        },
      },
    )
  }

  return (
    <form className="quick-task-form" onSubmit={submit}>
      <fieldset className="form" disabled={save.isPending}>
        <div className="quick-task-line">
          <input
            name="title"
            aria-label="Task name"
            placeholder="Add a task"
            required
            maxLength={120}
          />
          <input
            name="time"
            aria-label="Task time (optional)"
            placeholder="9:00"
            maxLength={5}
            pattern="(?:0?[1-9]|1[0-2]):[0-5][0-9]"
            title="Use a time such as 9:00"
          />
          <select name="period" aria-label="AM or PM">
            <option>AM</option>
            <option>PM</option>
          </select>
        </div>
        <PriorityChoices value={priority} onChange={setPriority} />
        <button className="pill primary">{save.isPending ? 'Adding…' : 'Add task'}</button>
      </fieldset>
      {save.error && <ErrorNotice error={save.error} />}
    </form>
  )
}
