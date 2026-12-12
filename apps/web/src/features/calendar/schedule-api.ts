export type ScheduleDomain =
  'calendar' | 'tasks' | 'rules' | 'self-care' | 'fitness' | 'groceries' | 'money' | 'notebook'
export type ScheduleKind =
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
export interface ScheduledActivity {
  key: string
  domain: ScheduleDomain
  sourceId: string
  occurrenceDate: string | null
  kind: ScheduleKind
  title: string
  date: string
  endDate: string
  time: string | null
  startsAt: string | null
  endsAt: string | null
  state: 'open' | 'completed' | 'expected' | 'paid'
  href: string
  actions: ('open' | 'toggle-task')[]
  deadline?: string
  progress?: { completed: number; total: number }
  payment?: { amountMinor: string; currency: string; automatic: boolean }
}
export interface SchedulePage {
  domains: ScheduleDomain[]
  items: ScheduledActivity[]
  truncated: boolean
}

export const activityLabels: Record<ScheduleKind, string> = {
  event: 'Event',
  task: 'Task',
  deadline: 'Deadline',
  habit: 'Habit',
  commitment: 'Commitment',
  routine: 'Routine',
  activity: 'Self-care',
  workout: 'Workout',
  shopping: 'Shopping',
  meal: 'Meal',
  bill: 'Payment due',
  review: 'Note review',
}

export function scheduledTaskToggle(activity: ScheduledActivity) {
  const path = '/tasks/' + activity.sourceId
  const completing = activity.state !== 'completed'
  return activity.occurrenceDate
    ? {
        path: path + '/occurrences/' + activity.occurrenceDate,
        method: 'PUT' as const,
        body: { state: completing ? 'completed' : 'open' },
      }
    : { path: path + '/completion', method: 'PUT' as const, body: { completed: completing } }
}
