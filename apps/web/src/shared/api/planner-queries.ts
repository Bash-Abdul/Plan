import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useModules } from '../../features/workspace/workspace-api'
import { useWorkspace } from '../../features/workspace/workspace-context'
import { api, apiVoid } from './client'
import type { ApiOptions } from './client'

type PlannerDomain =
  | 'tasks'
  | 'calendar'
  | 'routines'
  | 'today'
  | 'schedule'
  | 'assistance'
  | 'groceries'
  | 'self-care'
  | 'fitness'
  | 'notebook'
  | 'money'

export function usePlannerQuery<T>(domain: PlannerDomain, path: string, enabled = true) {
  const { account, preferences } = useWorkspace()
  const modules = useModules(account.id).data?.modules ?? []
  return useQuery({
    queryKey: [
      'account',
      account.id,
      domain,
      path,
      preferences.timezone,
      ...(domain === 'calendar' ||
      domain === 'today' ||
      domain === 'schedule' ||
      domain === 'assistance'
        ? modules
            .filter((setting) => setting.enabled)
            .map((setting) => setting.moduleId)
            .sort()
        : []),
    ],
    enabled,
    queryFn: ({ signal }) => api<T>(path, { accountId: account.id, signal }),
  })
}

interface Write {
  path: string
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: ApiOptions['body']
}

export function usePlannerWrite(domain: Exclude<PlannerDomain, 'today' | 'schedule'>) {
  const { account } = useWorkspace()
  const client = useQueryClient()
  return useMutation({
    mutationKey: ['account', account.id, domain],
    mutationFn: ({ path, method, body }: Write) =>
      apiVoid(path, { method, body, accountId: account.id }),
    onSuccess: async () => {
      const affected: PlannerDomain[] =
        domain === 'tasks'
          ? ['tasks', 'calendar', 'today', 'schedule', 'assistance']
          : [...new Set<PlannerDomain>([domain, 'today', 'schedule', 'assistance'])]
      await Promise.all(
        affected.map((key) => client.invalidateQueries({ queryKey: ['account', account.id, key] })),
      )
    },
  })
}
