const tag = 'dayfold-assistance'
const api = new URL(self.location.href).searchParams.get('api')
const route = /^\/(today|tasks|calendar|groceries|self-care|fitness|notebook|money|rules)(\/|$)/

function validId(value) {
  return typeof value === 'string' && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value)
}

async function destination(id) {
  if (!api || !validId(id)) return null
  try {
    const url = new URL('/api/v1/assistance/push/notice/' + id, api)
    const response = await fetch(url, {
      credentials: 'include',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(3500),
    })
    if (!response.ok) return null
    const result = await response.json()
    if (typeof result.href !== 'string') return null
    const href = new URL(result.href, self.location.origin)
    return href.origin === self.location.origin && route.test(href.pathname) ? href.href : null
  } catch {
    return null
  }
}

self.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      let id
      try {
        id = event.data?.json()?.id
      } catch {
        return
      }
      if (!(await destination(id))) return
      await self.registration.showNotification('Dayfold', {
        body: 'Open Dayfold to see what needs your attention.',
        icon: '/favicon.png',
        tag,
        data: { id },
      })
    })(),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    (async () => {
      const href = await destination(event.notification.data?.id)
      if (!href) return
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const existing = windows.find((client) => client.url === href)
      if (existing) await existing.focus()
      else await self.clients.openWindow(href)
    })(),
  )
})
