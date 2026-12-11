import { api, apiOrigin, apiVoid } from '../../../shared/api/client'

const DEVICE_ROOT = '/push/subscriptions/'

export function supportsBrowserPush(): boolean {
  return (
    window.isSecureContext &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'subtle' in crypto
  )
}

export async function prepareBrowserPush(): Promise<ServiceWorkerRegistration> {
  const script = new URL('/dayfold-push.js', window.location.origin)
  script.searchParams.set('api', new URL(apiOrigin, window.location.origin).origin)
  await navigator.serviceWorker.register(script, { scope: '/' })
  return navigator.serviceWorker.ready
}

export async function deviceId(subscription: PushSubscription): Promise<string> {
  const url = new URL(subscription.endpoint).href
  const digest = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url)),
  )
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function isRegistered(
  accountId: string,
  subscription: PushSubscription,
): Promise<boolean> {
  const id = await deviceId(subscription)
  return (await api<{ registered: boolean }>(DEVICE_ROOT + id, { accountId })).registered
}

export async function registerPush(
  accountId: string,
  subscription: PushSubscription,
): Promise<void> {
  const { endpoint, expirationTime, keys } = subscription.toJSON()
  await api('/push/subscriptions', {
    method: 'POST',
    accountId,
    body: {
      endpoint,
      expirationTime: expirationTime ?? null,
      auth: keys?.auth,
      p256dh: keys?.p256dh,
    },
  })
}

export async function removeBrowserPush(accountId?: string): Promise<void> {
  if (!supportsBrowserPush()) return
  const registration = await navigator.serviceWorker.getRegistration('/')
  if (!registration) return
  const notifications = await registration.getNotifications({ tag: 'dayfold-assistance' })
  notifications.forEach((notification) => notification.close())
  const subscription = await registration.pushManager.getSubscription()
  if (!subscription) return
  const unregister = async () => {
    if (!accountId) return
    await apiVoid(DEVICE_ROOT + (await deviceId(subscription)), {
      method: 'DELETE',
      accountId,
      signal: AbortSignal.timeout(2000),
    })
  }
  await Promise.all([subscription.unsubscribe(), unregister()])
}
