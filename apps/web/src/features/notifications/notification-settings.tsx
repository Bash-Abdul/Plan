import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { api } from '../../shared/api/client'
import { AssistanceSettings } from '../assistance/assistance-settings'
import { useWorkspace } from '../workspace/workspace-context'

interface Channels {
  inApp: boolean
  email: boolean
}

export function NotificationSettings() {
  const { account } = useWorkspace()
  const client = useQueryClient()
  const key = ['account', account.id, 'notifications', 'preferences']
  const path = '/notifications/preferences'
  const channels = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api<Channels>(path, { accountId: account.id, signal }),
  })
  const save = useMutation({
    mutationKey: key,
    mutationFn: (body: Channels) =>
      api<Channels>(path, { method: 'PUT', body, accountId: account.id }),
    onSuccess: async (updated) => {
      await client.cancelQueries({ queryKey: key, exact: true })
      client.setQueryData(key, updated)
    },
  })

  return (
    <div className="stack">
      <section className="card stack">
        <h2>Notifications</h2>
        {channels.isPending ? (
          <Loading />
        ) : !channels.data ? (
          <RequestFailure error={channels.error} retry={() => void channels.refetch()} />
        ) : (
          <fieldset className="form" disabled={save.isPending}>
            <legend>Planner reminder channels</legend>
            <label className="module-check">
              <input
                type="checkbox"
                checked={channels.data.inApp}
                onChange={(event) =>
                  save.mutate({ inApp: event.target.checked, email: channels.data.email })
                }
              />{' '}
              In-app notifications
            </label>
            <label className="module-check">
              <input
                type="checkbox"
                checked={channels.data.email}
                onChange={(event) =>
                  save.mutate({ email: event.target.checked, inApp: channels.data.inApp })
                }
              />{' '}
              Email reminders
            </label>
            {!account.emailVerified && (
              <p className="muted">
                <Link to="/settings/profile">Verify your email</Link> to receive email reminders.
              </p>
            )}
            <p className="muted">Account security email is always sent when requested.</p>
            {save.error && <ErrorNotice error={save.error} />}
            {save.isSuccess && <p role="status">Preferences saved.</p>}
          </fieldset>
        )}
      </section>
      <AssistanceSettings />
    </div>
  )
}
