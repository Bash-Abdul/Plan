import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../shared/api/client'
import { sessionKey } from '../../shared/api/query-client'
import type { Account } from '../auth/session'

export const MODULES = {
  tasks: 'Tasks',
  calendar: 'Calendar',
  groceries: 'Groceries',
  'self-care': 'Self-care',
  fitness: 'Fitness',
  notebook: 'Notebook',
  money: 'Money',
  rules: 'Rules',
} as const

export type ModuleId = keyof typeof MODULES
export type Theme = 'system' | 'light' | 'dark'

export interface Preferences {
  timezone: string
  locale: string
  currency: string
  theme: Theme
  firstDayOfWeek: number
  onboardingCompletedAt: string | null
}

export type PreferenceInput = Omit<Preferences, 'onboardingCompletedAt'>

export interface ModuleSetting {
  moduleId: ModuleId
  enabled: boolean
  displayLabel: string | null
}

interface WorkspaceModules {
  modules: ModuleSetting[]
}
const preferencesKey = (accountId: string) => ['account', accountId, 'preferences'] as const
const modulesKey = (accountId: string) => ['account', accountId, 'workspace-modules'] as const

export function usePreferences(accountId: string) {
  return useQuery(
    queryOptions({
      queryKey: preferencesKey(accountId),
      queryFn: ({ signal }) => api<Preferences>('/users/me/preferences', { accountId, signal }),
    }),
  )
}

export function useModules(accountId: string) {
  return useQuery(
    queryOptions({
      queryKey: modulesKey(accountId),
      queryFn: ({ signal }) => api<WorkspaceModules>('/users/me/modules', { accountId, signal }),
    }),
  )
}

export function useSavePreferences(accountId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationKey: preferencesKey(accountId),
    mutationFn: (body: Partial<PreferenceInput>) =>
      api<Preferences>('/users/me/preferences', { method: 'PATCH', accountId, body }),
    onSuccess: async (preferences) => {
      await client.cancelQueries({ queryKey: preferencesKey(accountId), exact: true })
      if (client.getQueryData<Account | null>(sessionKey)?.id !== accountId) return
      client.setQueryData(preferencesKey(accountId), preferences)
      void client.invalidateQueries({ queryKey: preferencesKey(accountId), exact: true })
    },
  })
}

export function useSaveModules(accountId: string, completeOnboarding = false) {
  const client = useQueryClient()
  return useMutation({
    mutationKey: modulesKey(accountId),
    mutationFn: async (modules: ModuleSetting[]) => {
      const configuration = await api<WorkspaceModules>('/users/me/modules', {
        method: 'PUT',
        accountId,
        body: { modules },
      })
      if (completeOnboarding) {
        const preferences = await api<Preferences>('/users/me/onboarding', {
          method: 'PUT',
          accountId,
        })
        return { ...configuration, preferences }
      }
      return configuration
    },
    onSuccess: async (result) => {
      const moduleQuery = { queryKey: modulesKey(accountId), exact: true }
      const preferenceQuery = { queryKey: preferencesKey(accountId), exact: true }
      await client.cancelQueries(moduleQuery)
      if ('preferences' in result) await client.cancelQueries(preferenceQuery)
      if (client.getQueryData<Account | null>(sessionKey)?.id !== accountId) return
      client.setQueryData(moduleQuery.queryKey, { modules: result.modules })
      if ('preferences' in result) {
        client.setQueryData(preferenceQuery.queryKey, result.preferences)
        void client.invalidateQueries(preferenceQuery)
      }
      void client.invalidateQueries(moduleQuery)
    },
  })
}
