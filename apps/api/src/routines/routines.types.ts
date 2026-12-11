import type { OccurrenceState, RepeatRule } from '../recurrence/recurrence.types.js'

export const RULE_KINDS = ['commitment', 'habit', 'routine', 'activity'] as const
export type RuleKind = (typeof RULE_KINDS)[number]

export interface RuleFields {
  kind: RuleKind
  title: string
  description: string | null
  category: string | null
}

export interface RuleRecord extends RuleFields {
  id: string
  seriesId: string | null
  retired: boolean
}

export interface Step {
  id: string
  label: string
  note: string | null
  position: number
  createdOn: string
  retiredOn: string | null
}

export interface Rule extends RuleRecord {
  steps: Step[]
  startDate: string | null
  time: string | null
  repeat: RepeatRule | null
}

export interface RuleOccurrence {
  id: string
  kind: RuleKind
  title: string
  category: string | null
  retired: boolean
  date: string
  time: string | null
  state: OccurrenceState
  steps: { id: string; label: string; note: string | null; completed: boolean }[]
}
