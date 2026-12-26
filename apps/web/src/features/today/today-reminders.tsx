import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, apiVoid } from '../../shared/api/client'
import type { InboxPage } from '../notifications/notification-center'
import { useWorkspace } from '../workspace/workspace-context'

export function useTodayInbox() {
  const { account } = useWorkspace()
  return useQuery({
    queryKey: ['account', account.id, 'notifications', 'dashboard'],
    queryFn: ({ signal }) =>
      api<InboxPage>('/notifications?limit=20', { accountId: account.id, signal }),
    refetchInterval: 45_000,
    refetchIntervalInBackground: false,
  })
}

export function useTodayNoticeRead() {
  const { account } = useWorkspace()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiVoid('/notifications/' + id + '/read', {
        accountId: account.id,
        method: 'PUT',
      }),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: ['account', account.id, 'notifications'] }),
  })
}
