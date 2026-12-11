import type { OccurrenceState, RepeatRule } from '../../shared/planner/recurrence-fields'

export type RuleKind = 'commitment' | 'habit' | 'routine' | 'activity'
export type RuleSection = 'rules' | 'self-care'

export interface RuleSummary {
  id: string
  kind: RuleKind
  title: string
  description: string | null
  category: string | null
}

export interface Rule extends RuleSummary {
  seriesId: string | null
  retired: boolean
  steps: { id: string; label: string; note: string | null }[]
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

export interface RulePage {
  rules: RuleSummary[]
  occurrences: RuleOccurrence[]
  truncated: boolean
}
