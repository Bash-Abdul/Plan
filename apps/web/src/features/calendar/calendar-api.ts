import type { OccurrenceState, RepeatRule } from '../../shared/planner/recurrence-fields'

export interface CalendarEvent {
  seriesId: string | null
  retired: boolean
  repeat?: RepeatRule | null
  occurrenceDate?: string
  occurrenceState?: OccurrenceState
  id: string
  title: string
  description: string | null
  category: string | null
  allDay: boolean
  startsOn: string | null
  endsOn: string | null
  startsAt: string | null
  endsAt: string | null
  timezone: string | null
  displayStart: string
  displayEnd: string
  localStart: string | null
  localEnd: string | null
}

export interface ScheduledTask {
  id: string
  title: string
  scheduledDate: string
  scheduledTime: string | null
  completed: boolean
  occurrenceDate?: string
}

export interface CalendarPage {
  events: CalendarEvent[]
  tasks: ScheduledTask[]
  truncated: boolean
}

export function eventTime(event: CalendarEvent, timezone: string): string {
  if (!event.startsAt || !event.endsAt) return 'All day'
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: 'numeric',
    minute: '2-digit',
  })
  return format.format(new Date(event.startsAt)) + ' – ' + format.format(new Date(event.endsAt))
}
