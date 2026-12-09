export const FREQUENCIES = ['once', 'daily', 'weekly', 'monthly'] as const
export const OCCURRENCE_STATES = ['open', 'completed', 'skipped'] as const
export type Frequency = (typeof FREQUENCIES)[number]
export type OccurrenceState = (typeof OCCURRENCE_STATES)[number]

export interface RepeatRule {
  frequency: Frequency
  until?: string | null
  weekdays?: number[]
}

export interface SeriesPlan {
  frequency: Frequency
  startDate: string
  until: string | null
  weekdays: number[]
  time: string | null
  timezone: string | null
  durationMins: number | null
  allDayDays: number | null
  deadlineOffset: number | null
}

export interface SeriesVersion extends SeriesPlan {
  seriesId: string
  effectiveOn: string
  endsBefore: string | null
}

export interface Occurrence {
  seriesId: string
  date: string
  state: OccurrenceState
  completedAt: string | null
  plan: SeriesPlan
}
