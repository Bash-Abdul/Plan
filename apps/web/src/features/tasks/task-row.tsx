import { Pencil } from 'lucide-react'
import { short } from '../../shared/planner/model'
import { Toggle } from '../../shared/ui/planner-ui'
import type { Task } from './task-api'

export function TaskRow({
  task,
  disabled,
  onToggle,
  onEdit,
  onSkip,
  compact = false,
}: {
  task: Task
  disabled?: boolean
  onToggle: () => void
  onEdit: () => void
  onSkip?: () => void
  compact?: boolean
}) {
  return (
    <div
      className={compact ? 'row task-list-row summary-entry' : 'row task-list-row'}
      data-done={Boolean(task.completedAt)}
    >
      {(!task.seriesId || task.occurrenceDate) && (
        <fieldset disabled={disabled}>
          <Toggle
            value={Boolean(task.completedAt)}
            label={task.occurrenceState === 'skipped' ? 'Reopen ' + task.title : task.title}
            onClick={onToggle}
          />
        </fieldset>
      )}
      <span className="row-title summary-entry-title">{task.title}</span>
      <span className="meta">
        {task.occurrenceState === 'skipped' && <span>Skipped </span>}
        {task.scheduledTime && <span>{task.scheduledTime} </span>}
        {task.deadline && (
          <span className={task.overdue ? 'danger' : ''}>
            {task.overdue ? 'Overdue ' : 'Due '}
            {short(task.deadline)}
          </span>
        )}
        {task.priority !== 'none' && !compact && (
          <span className="task-priority-badge" data-priority={task.priority}>
            <span className="task-priority-dot" aria-hidden="true" />
            {task.priority[0].toUpperCase() + task.priority.slice(1)}
          </span>
        )}
      </span>
      {onSkip && task.occurrenceState !== 'skipped' && (
        <button
          className="pill"
          type="button"
          disabled={disabled}
          onClick={onSkip}
          aria-label={'Skip ' + task.title}
        >
          Skip
        </button>
      )}
      <button className="edit" aria-label={'Edit ' + task.title} onClick={onEdit}>
        <Pencil size={14} />
      </button>
    </div>
  )
}
