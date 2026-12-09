import type { OccurrenceState, RepeatRule } from '../../shared/planner/recurrence-fields'

export const priorities = ['none', 'low', 'medium', 'high'] as const

export interface TaskCategory {
  id: string
  name: string
}
export interface Subtask {
  id: string
  title: string
  completedAt: string | null
}

export interface Task {
  seriesId: string | null
  retired: boolean
  repeat?: RepeatRule | null
  occurrenceDate?: string
  occurrenceState?: OccurrenceState
  id: string
  title: string
  description: string | null
  priority: (typeof priorities)[number]
  scheduledDate: string | null
  scheduledTime: string | null
  deadline: string | null
  category: TaskCategory | null
  completedAt: string | null
  subtasks: Subtask[]
  overdue?: boolean
}

export interface TaskPage {
  items: Task[]
  nextOffset: number | null
  truncated?: boolean
}

export function taskToggle(task: Task) {
  const base = '/tasks/' + task.id
  return task.occurrenceDate
    ? {
        path: base + '/occurrences/' + task.occurrenceDate,
        method: 'PUT' as const,
        body: { state: task.occurrenceState === 'open' ? 'completed' : 'open' },
      }
    : { path: base + '/completion', method: 'PUT' as const, body: { completed: !task.completedAt } }
}
