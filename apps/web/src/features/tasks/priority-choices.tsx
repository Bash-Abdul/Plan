import type { Task } from './task-api'

type Priority = Task['priority']
const priorities: Priority[] = ['high', 'medium', 'low', 'none']

export function PriorityChoices({
  value,
  onChange,
}: {
  value: Priority
  onChange: (priority: Priority) => void
}) {
  return (
    <div className="task-priority-choices" role="group" aria-label="Priority">
      {priorities.map((priority) => (
        <button
          key={priority}
          type="button"
          className="task-priority-choice"
          data-priority={priority}
          aria-pressed={value === priority}
          onClick={() => onChange(priority)}
        >
          <span className="task-priority-dot" aria-hidden="true" />
          {priority[0].toUpperCase() + priority.slice(1)}
        </button>
      ))}
    </div>
  )
}
