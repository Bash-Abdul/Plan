import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../../shared/api/client'
import { removeBrowserPush } from '../notifications/push/browser-push'
import { sessionKey } from '../../shared/api/query-client'

export interface Account {
  id: string
  name: string
  email: string
  emailVerified: boolean
}

async function readSession(signal: AbortSignal): Promise<Account | null> {
  try {
    const { user } = await api<{ user: Account }>('/users/me', { signal })
    return user
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

const sessionOptions = queryOptions({
  queryKey: sessionKey,
  queryFn: ({ signal }) => readSession(signal),
  staleTime: 10_000,
  refetchOnWindowFocus: 'always',
  refetchOnReconnect: 'always',
})

export function useSession() {
  return useQuery(sessionOptions)
}

async function clearAccountState(client: QueryClient): Promise<void> {
  await client.cancelQueries({ queryKey: ['account'] })
  client.removeQueries({ queryKey: ['account'] })
  client.getMutationCache().clear()
}

export function useAuthAction(action: 'login' | 'register' | 'logout') {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (input?: { email: string; password: string; name?: string }) => {
      const path = { login: 'sign-in/email', register: 'sign-up/email', logout: 'sign-out' }[action]
      if (action === 'logout') {
        const accountId = client.getQueryData<Account | null>(sessionKey)?.id
        await removeBrowserPush(accountId).catch(() => undefined)
      }
      await api<unknown>('/auth/' + path, { method: 'POST', body: input })
    },
    onSuccess: async () => {
      await clearAccountState(client)
      await client.resetQueries({ queryKey: sessionKey, exact: true })
    },
  })
}

export function discardOtherAccounts(client: QueryClient, accountId: string | undefined): void {
  const filter = {
    queryKey: ['account'],
    predicate: (query: { queryKey: readonly unknown[] }) => query.queryKey[1] !== accountId,
  }
  void client.cancelQueries(filter)
  client.removeQueries(filter)
}
