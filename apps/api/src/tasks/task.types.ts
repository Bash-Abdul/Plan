import type { OccurrenceState, RepeatRule } from '../recurrence/recurrence.types.js'

export const PRIORITIES = ['none', 'low', 'medium', 'high'] as const
export type TaskPriority = (typeof PRIORITIES)[number]

export interface TaskCategory {
  id: string
  name: string
}

export interface Subtask {
  id: string
  title: string
  completedAt: string | null
}

export interface TaskInput {
  title: string
  description: string | null
  priority: TaskPriority
  scheduledDate: string | null
  scheduledTime: string | null
  deadline: string | null
  categoryId: string | null
}

export interface Task extends TaskInput {
  seriesId: string | null
  retired: boolean
  repeat?: RepeatRule | null
  occurrenceDate?: string
  occurrenceState?: OccurrenceState
  id: string
  completedAt: string | null
  category: TaskCategory | null
  subtasks: Subtask[]
}

export interface TaskView extends Task {
  overdue: boolean
}

export interface TaskFilter {
  from?: string
  to?: string
  categoryId?: string
  status?: 'open' | 'completed'
  sort?: 'schedule' | 'deadline'
  carryForward?: string
  offset: number
  limit: number
}

export interface ScheduledTask {
  id: string
  title: string
  scheduledDate: string
  scheduledTime: string | null
  completed: boolean
  occurrenceDate?: string
}
