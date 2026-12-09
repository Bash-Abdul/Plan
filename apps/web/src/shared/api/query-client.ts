import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError } from './client'

export const sessionKey = ['auth', 'session'] as const

function restoreSession(error: unknown, accountScoped: boolean): void {
  if (
    accountScoped &&
    error instanceof ApiError &&
    (error.status === 401 || error.status === 412)
  ) {
    void queryClient.resetQueries({ queryKey: sessionKey, exact: true })
  }
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => restoreSession(error, query.queryKey[0] === 'account'),
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      restoreSession(error, mutation.options.mutationKey?.[0] === 'account')
    },
  }),
  defaultOptions: {
    queries: { staleTime: 30_000, gcTime: 5 * 60_000, retry: false },
    mutations: { retry: false },
  },
})
