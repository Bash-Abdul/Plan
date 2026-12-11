import type { ModuleIdentifier } from '../users/workspace.types.js'

export type ActivityKind =
  | 'event'
  | 'task'
  | 'deadline'
  | 'habit'
  | 'commitment'
  | 'routine'
  | 'activity'
  | 'workout'
  | 'shopping'
  | 'meal'
  | 'bill'
  | 'review'
export type ActivityState = 'open' | 'completed' | 'expected' | 'paid'

export interface ScheduledActivity {
  key: string
  domain: ModuleIdentifier
  sourceId: string
  occurrenceDate: string | null
  kind: ActivityKind
  title: string
  date: string
  endDate: string
  time: string | null
  startsAt: string | null
  endsAt: string | null
  state: ActivityState
  href: string
  actions: ('open' | 'toggle-task')[]
  deadline?: string
  progress?: { completed: number; total: number }
  payment?: { amountMinor: string; currency: string; automatic: boolean }
}

export interface ScheduleView {
  items: ScheduledActivity[]
  domains: ModuleIdentifier[]
  truncated: boolean
}
