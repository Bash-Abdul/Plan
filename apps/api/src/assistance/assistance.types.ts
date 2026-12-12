import { MODULE_IDS } from '../users/workspace.types.js'
import type { ModuleIdentifier } from '../users/workspace.types.js'

export const LEVELS = ['essential', 'balanced', 'detailed'] as const
export const FREQUENCIES = ['as-needed', 'daily', 'weekly'] as const

export interface AssistancePreferences {
  enabled: boolean
  level: (typeof LEVELS)[number]
  frequency: (typeof FREQUENCIES)[number]
  domains: ModuleIdentifier[]
  morningAt: string | null
  eveningAt: string | null
  weeklyDay: number
  weeklyAt: string | null
  monthly: boolean
  checkInAt: string | null
  stockThreshold: number | null
  quietStart: string | null
  quietEnd: string | null
  inApp: boolean
  email: boolean
  emailBriefings: boolean
  detailedEmailBriefings: boolean
  emailDeadlines: boolean
  emailPayments: boolean
  push: boolean
}

export function defaultAssistance(): AssistancePreferences {
  return {
    enabled: false,
    level: 'balanced',
    frequency: 'as-needed',
    domains: [...MODULE_IDS],
    morningAt: '08:00',
    eveningAt: '20:00',
    weeklyDay: 0,
    weeklyAt: '18:00',
    monthly: true,
    checkInAt: '19:00',
    stockThreshold: 1,
    quietStart: null,
    quietEnd: null,
    inApp: true,
    email: false,
    emailBriefings: true,
    detailedEmailBriefings: false,
    emailDeadlines: true,
    emailPayments: true,
    push: false,
  }
}

export type AssistanceKind =
  | 'deadline-soon'
  | 'deadline-today'
  | 'overdue-tasks'
  | 'unfinished-plan'
  | 'task-backlog'
  | 'appointment'
  | 'schedule-conflict'
  | 'shopping'
  | 'meal-plan'
  | 'routine'
  | 'check-in'
  | 'low-stock'
  | 'workout'
  | 'missed-workout'
  | 'missed-commitments'
  | 'training-goal'
  | 'note-review'
  | 'bill-soon'
  | 'overdue-bills'
  | 'budget-threshold'
  | 'commitment'
  | 'consistency'
  | 'morning'
  | 'evening'
  | 'weekly'
  | 'monthly'

export interface AssistanceCandidate {
  userId: string
  key: string
  kind: AssistanceKind
  domain: ModuleIdentifier | null
  sourceId: string | null
  occurrenceDate: string
  manualOccurrenceDate?: string
  manualAnchorAt?: string | null
  priority: 'essential' | 'balanced' | 'detailed'
  title: string
  eligibleAt: Date
  expiresAt: Date
  href: string
  lines?: string[]
  privateLines?: string[]
  emailDetails?: string[]
  interrupt: boolean
}

export type AssistanceInsight = Pick<
  AssistanceCandidate,
  'key' | 'kind' | 'title' | 'href' | 'domain' | 'occurrenceDate'
>
