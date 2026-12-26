import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import { ErrorNotice } from '../../../app/feedback'
import { ApiError, api } from '../../../shared/api/client'
import { SettingsCard } from '../../settings/settings-card'
import { useWorkspace } from '../../workspace/workspace-context'
import {
  isRegistered,
  prepareBrowserPush,
  registerPush,
  removeBrowserPush,
  supportsBrowserPush,
} from './browser-push'

export function BrowserPushSettings({ enabled }: { enabled: boolean }) {
  const { account } = useWorkspace()
  const cache = useQueryClient()
  const queryKey = ['account', account.id, 'browser-push']
  const supported = supportsBrowserPush()
  const device = useQuery({
    queryKey,
    enabled: supported,
    queryFn: async ({ signal }) => {
      const { publicKey } = await api<{ publicKey: string | null }>('/push/configuration', {
        accountId: account.id,
        signal,
      })
      if (!publicKey) return null
      const registration = await prepareBrowserPush()
      const subscription = await registration.pushManager.getSubscription()
      const registered = subscription ? await isRegistered(account.id, subscription) : false
      return { publicKey, registration, subscription, registered }
    },
    staleTime: 0,
  })
  const change = useMutation({
    mutationFn: (operation: Promise<void>) => operation,
    onSettled: () => cache.invalidateQueries({ queryKey }),
  })

  async function turnOn(): Promise<void> {
    if (!device.data) return
    const { registration, publicKey, subscription, registered } = device.data
    if (subscription && !registered) await subscription.unsubscribe()
    // Call subscribe directly from the button so the browser can prompt for permission.
    const active = await registration.pushManager.subscribe({
      applicationServerKey: publicKey,
      userVisibleOnly: true,
    })
    try {
      await registerPush(account.id, active)
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) await active.unsubscribe()
      throw error
    }
  }

  if (!supported)
    return (
      <SettingsCard title="Browser notifications" icon={Bell} tone="slate">
        <p className="profile-caption">
          This browser cannot receive push here. On iPhone or iPad, open Dayfold from your Home
          Screen.
        </p>
      </SettingsCard>
    )
  if (device.isPending) return null
  if (device.error)
    return (
      <SettingsCard title="Browser notifications" icon={Bell} tone="slate">
        <ErrorNotice error={device.error} />
      </SettingsCard>
    )
  if (!device.data)
    return (
      <SettingsCard title="Browser notifications" icon={Bell} tone="slate">
        <p className="profile-caption">Push is unavailable on this Dayfold server.</p>
      </SettingsCard>
    )
  const denied = Notification.permission === 'denied'

  return (
    <SettingsCard title="Browser notifications" icon={Bell} tone="slate">
      <p className="profile-caption">
        {device.data.registered
          ? enabled
            ? 'This browser is subscribed.'
            : 'This browser is subscribed. Enable browser push above to receive notices.'
          : 'Get a discreet alert on this device when something needs your attention.'}
      </p>
      {denied && (
        <p className="profile-caption">
          Allow notifications in your browser settings to subscribe.
        </p>
      )}
      <div className="browser-push-actions">
        <button
          type="button"
          className="pill"
          disabled={change.isPending || (!device.data.registered && denied)}
          onClick={() =>
            change.mutate(device.data?.registered ? removeBrowserPush(account.id) : turnOn())
          }
        >
          <Bell size={15} aria-hidden="true" />
          {device.data.registered ? 'Remove this browser' : 'Subscribe this browser'}
        </button>
      </div>
      {change.error && <ErrorNotice error={change.error} />}
    </SettingsCard>
  )
}
