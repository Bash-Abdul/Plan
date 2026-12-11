export const REMINDER_SOURCES = ['task', 'event', 'rule', 'workout'] as const
export type ReminderSource = (typeof REMINDER_SOURCES)[number]
export type ReminderModule = 'tasks' | 'calendar' | 'rules' | 'self-care' | 'fitness'

export interface ReminderDefinition {
  id: string
  userId: string
  source: ReminderSource
  sourceId: string
  offsetMinutes: number | null
  explicitAt: Date | null
  occurrenceDate: string | null
  inApp: boolean
  email: boolean
  retired: boolean
}

export type ReminderSettings = Omit<ReminderDefinition, 'id' | 'userId' | 'retired'>

export interface ReminderTarget {
  title: string
  module: ReminderModule
  sourceDate: string
}

export interface ReminderPlan extends ReminderTarget {
  dueAt: Date
  occurrenceDate: string
}
