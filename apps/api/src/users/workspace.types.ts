export const MODULE_IDS = [
  'tasks',
  'calendar',
  'groceries',
  'self-care',
  'fitness',
  'notebook',
  'money',
  'rules',
] as const

export const THEMES = ['system', 'light', 'dark'] as const
export type ModuleIdentifier = (typeof MODULE_IDS)[number]

export interface Preferences {
  timezone: string
  locale: string
  currency: string
  theme: (typeof THEMES)[number]
  firstDayOfWeek: number
  onboardingCompletedAt: string | null
}

export interface WorkspaceModuleSetting {
  moduleId: ModuleIdentifier
  enabled: boolean
  displayLabel: string | null
}

export interface WorkspaceConfiguration {
  modules: WorkspaceModuleSetting[]
}

export const DEFAULT_PREFERENCES: Readonly<Preferences> = {
  timezone: 'UTC',
  locale: 'en-GB',
  currency: 'GBP',
  theme: 'system',
  firstDayOfWeek: 1,
  onboardingCompletedAt: null,
}

export const LIFE_SPACE_IDS = ['wellbeing', 'home', 'finances'] as const
export type LifeSpaceId = (typeof LIFE_SPACE_IDS)[number]

export interface LifeSpacePreferences {
  visible: LifeSpaceId[]
}
