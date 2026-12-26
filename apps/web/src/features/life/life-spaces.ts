import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { HeartPulse, House, Wallet } from 'lucide-react'
import { api } from '../../shared/api/client'
import { sessionKey } from '../../shared/api/query-client'
import type { Account } from '../auth/session'
import type { ModuleId, ModuleSetting } from '../workspace/workspace-api'
import { useWorkspace } from '../workspace/workspace-context'

export const spaceIds = ['wellbeing', 'home', 'finances'] as const
export type SpaceId = (typeof spaceIds)[number]
export const spaces = {
  wellbeing: {
    name: 'Wellbeing',
    caption: 'Fitness, self-care and personal records.',
    Icon: HeartPulse,
    modules: ['fitness', 'self-care', 'rules'],
  },
  home: {
    name: 'Home',
    caption: 'Shopping, meals and household upkeep.',
    Icon: House,
    modules: ['groceries', 'tasks', 'self-care', 'rules'],
  },
  finances: {
    name: 'Finances',
    caption: 'Income, spending, bills and budgets.',
    Icon: Wallet,
    modules: ['money'],
  },
} satisfies Record<
  SpaceId,
  { name: string; caption: string; Icon: typeof House; modules: ModuleId[] }
>

export function lifeHref(
  path: string,
  date?: string | null,
  extra?: Record<string, string>,
): string {
  const params = new URLSearchParams(extra)
  if (date) params.set('date', date)
  return params.size ? path + '?' + params : path
}

interface SpaceTab {
  id:
    | 'fitness'
    | 'self-care'
    | 'records'
    | 'shopping'
    | 'meals'
    | 'upkeep'
    | 'overview'
    | 'transactions'
    | 'bills'
    | 'budgets'
  label: string
  href: string
}

export function spaceTabs(
  space: SpaceId,
  modules: ModuleSetting[],
  date?: string | null,
): SpaceTab[] {
  const enabled = (id: ModuleId) =>
    modules.some(({ moduleId, enabled }) => moduleId === id && enabled)
  const tabs: SpaceTab[] = []
  if (space === 'wellbeing') {
    if (enabled('fitness'))
      tabs.push({ id: 'fitness', label: 'Fitness', href: lifeHref('/fitness', date) })
    if (enabled('self-care'))
      tabs.push({ id: 'self-care', label: 'Self-care', href: lifeHref('/self-care', date) })
    if (enabled('fitness') || enabled('self-care')) {
      tabs.push({
        id: 'records',
        label: 'Personal records',
        href: lifeHref('/my-life/wellbeing/records', date),
      })
    }
  }
  if (space === 'home') {
    if (enabled('groceries')) {
      tabs.push(
        {
          id: 'shopping',
          label: 'Shopping lists',
          href: lifeHref('/groceries', date, { view: 'shopping' }),
        },
        {
          id: 'meals',
          label: 'Meal planning',
          href: lifeHref('/groceries', date, { view: 'meals' }),
        },
      )
    }
    if (enabled('tasks') || enabled('self-care') || enabled('rules')) {
      tabs.push({
        id: 'upkeep',
        label: 'Household upkeep',
        href: lifeHref('/my-life/home/upkeep', date),
      })
    }
  }
  if (space === 'finances' && enabled('money')) {
    tabs.push(
      { id: 'overview', label: 'Overview', href: lifeHref('/money', date) },
      {
        id: 'transactions',
        label: 'Transactions',
        href: lifeHref('/money', date, { section: 'transactions' }),
      },
      {
        id: 'bills',
        label: 'Bills and subscriptions',
        href: lifeHref('/money', date, { section: 'bills' }),
      },
      { id: 'budgets', label: 'Budgets', href: lifeHref('/money', date, { section: 'budgets' }) },
    )
  }
  return tabs
}

interface LifeSpaces {
  visible: SpaceId[]
}

const path = '/users/me/life-spaces'

export function useLifeSpaces() {
  const { account } = useWorkspace()
  const key = ['account', account.id, 'life-spaces']
  const client = useQueryClient()
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api<LifeSpaces>(path, { accountId: account.id, signal }),
  })
  const save = useMutation({
    mutationKey: key,
    mutationFn: (visible: SpaceId[]) =>
      api<LifeSpaces>(path, { accountId: account.id, method: 'PUT', body: { visible } }),
    onSuccess: async (configuration) => {
      await client.cancelQueries({ queryKey: key, exact: true })
      if (client.getQueryData<Account | null>(sessionKey)?.id === account.id) {
        client.setQueryData(key, configuration)
      }
    },
  })
  return { query, save }
}
