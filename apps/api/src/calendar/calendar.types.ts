import type { OccurrenceState, RepeatRule } from '../recurrence/recurrence.types.js'

export interface EventFields {
  title: string
  description: string | null
  category: string | null
}

export type EventTiming =
  | { allDay: true; startsOn: string; endsOn: string; startsAt: null; endsAt: null; timezone: null }
  | { allDay: false; startsOn: null; endsOn: null; startsAt: Date; endsAt: Date; timezone: string }

export type EventInput = EventFields & EventTiming

export interface CalendarEvent extends EventFields {
  seriesId: string | null
  retired: boolean
  repeat?: RepeatRule | null
  occurrenceDate?: string
  occurrenceState?: OccurrenceState
  id: string
  allDay: boolean
  startsOn: string | null
  endsOn: string | null
  startsAt: string | null
  endsAt: string | null
  timezone: string | null
}

export interface EventView extends CalendarEvent {
  displayStart: string
  displayEnd: string
  localStart: string | null
  localEnd: string | null
}

export interface DateRange {
  from: string
  to: string
}
