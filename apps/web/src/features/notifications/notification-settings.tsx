import { Bell, Mail, Smartphone } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import type { ReactElement } from 'react'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { api } from '../../shared/api/client'
import { sessionKey } from '../../shared/api/query-client'
import { AssistanceSettings } from '../assistance/assistance-settings'
import type { Account } from '../auth/session'
import { SettingsCard, SettingsGlyph } from '../settings/settings-card'
import { useWorkspace } from '../workspace/workspace-context'

interface Channels {
  inApp: boolean
  email: boolean
}

const channelOptions = [
  {
    id: 'inApp',
    label: 'In-app notifications',
    icon: Smartphone,
    description: 'See reminders in Dayfold',
  },
  { id: 'email', label: 'Email reminders', icon: Mail, description: 'Receive reminders by email' },
] as const

function ReminderChannels(): ReactElement {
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
      if (client.getQueryData<Account | null>(sessionKey)?.id === account.id) {
        client.setQueryData(key, updated)
      }
    },
  })

  if (channels.isPending) return <Loading label="Loading notification settings…" />
  const current = channels.data
  if (!current)
    return <RequestFailure error={channels.error} retry={() => void channels.refetch()} />
  return (
    <>
      <fieldset disabled={save.isPending} className="settings-channel-list">
        <legend className="visually-hidden">Planner reminder channels</legend>
        {channelOptions.map(({ id, label, description, icon }) => (
          <label className="settings-row settings-switch-row" key={id}>
            <SettingsGlyph icon={icon} tone={id === 'email' ? 'sand' : 'slate'} />
            <span className="settings-row-text">
              <strong id={'channel-' + id}>{label}</strong>
              <small>
                {id === 'email' && !account.emailVerified
                  ? 'Email verification required for delivery'
                  : description}
              </small>
            </span>
            <input
              type="checkbox"
              role="switch"
              className="settings-switch"
              aria-labelledby={'channel-' + id}
              checked={current[id]}
              onChange={(event) => save.mutate({ ...current, [id]: event.target.checked })}
            />
          </label>
        ))}
      </fieldset>
      <div className="settings-channel-note profile-caption">
        {!account.emailVerified && (
          <p>
            <Link to="/settings/profile">Verify your email</Link> to receive email reminders.
          </p>
        )}
        <p>Account security email is always sent when requested.</p>
      </div>
      {save.error && <ErrorNotice error={save.error} />}
      {save.isSuccess && (
        <p role="status" className="profile-status">
          Preferences saved.
        </p>
      )}
    </>
  )
}

export function NotificationSettings(): ReactElement {
  return (
    <div className="settings-dashboard settings-notifications">
      <div className="settings-page-heading">
        <SettingsGlyph icon={Bell} tone="sand" />
        <div>
          <h1>Notifications</h1>
          <p>Manage reminders, briefings and quiet hours.</p>
        </div>
      </div>
      <SettingsCard title="Reminder channels" icon={Bell} tone="sand">
        <ReminderChannels />
      </SettingsCard>
      <div className="settings-dashboard" id="assistance-settings" tabIndex={-1}>
        <AssistanceSettings />
      </div>
    </div>
  )
}
