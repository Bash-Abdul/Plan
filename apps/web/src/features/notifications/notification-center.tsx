import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { api, apiVoid } from '../../shared/api/client'
import { Empty, Modal } from '../../shared/ui/planner-ui'
import { useWorkspace } from '../workspace/workspace-context'

interface Notice {
  lines?: string[]
  id: string
  title: string
  href?: string
  readAt: string | null
  createdAt: string
}

export interface InboxPage {
  items: Notice[]
  next: string | null
  unread: number
}

export function NotificationBell() {
  const { account } = useWorkspace()
  const [open, setOpen] = useState(false)
  const count = useQuery({
    queryKey: ['account', account.id, 'notifications', 'unread'],
    queryFn: ({ signal }) =>
      api<{ unread: number }>('/notifications/unread', { accountId: account.id, signal }),
    refetchInterval: 45_000,
    refetchIntervalInBackground: false,
  })
  const unread = count.data?.unread ?? 0
  return (
    <>
      <button
        className="round notification-bell"
        type="button"
        title="Notifications"
        aria-label={unread ? 'Open notifications, ' + unread + ' unread' : 'Open notifications'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Bell size={17} aria-hidden="true" />
        {unread > 0 && (
          <span className="notification-badge" aria-hidden="true">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && <NotificationCenter close={() => setOpen(false)} />}
    </>
  )
}

export function NotificationCenter({ close }: { close: () => void }) {
  const { account, preferences } = useWorkspace()
  const client = useQueryClient()
  const key = ['account', account.id, 'notifications']
  const inbox = useInfiniteQuery({
    queryKey: [...key, 'inbox'],
    initialPageParam: '',
    queryFn: ({ signal, pageParam }) =>
      api<InboxPage>(
        '/notifications?' + new URLSearchParams(pageParam ? { before: pageParam } : {}),
        { accountId: account.id, signal },
      ),
    getNextPageParam: (last) => last.next ?? undefined,
    refetchInterval: 45_000,
    refetchIntervalInBackground: false,
  })
  const read = useMutation({
    mutationKey: key,
    mutationFn: (id?: string) =>
      apiVoid('/notifications/' + (id ? id + '/' : '') + 'read', {
        method: 'PUT',
        accountId: account.id,
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  })
  const items = inbox.data?.pages.flatMap((page) => page.items) ?? []
  const unread = inbox.data?.pages[0]?.unread ?? 0
  const dates = new Intl.DateTimeFormat(preferences.locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: preferences.timezone,
  })

  return (
    <Modal title="Notifications" onClose={close}>
      {inbox.isPending ? (
        <Loading label="Loading notifications…" />
      ) : !inbox.data ? (
        <RequestFailure error={inbox.error} retry={() => void inbox.refetch()} />
      ) : (
        <div className="stack">
          {inbox.error && <ErrorNotice error={inbox.error} />}
          {read.error && <ErrorNotice error={read.error} />}
          {unread > 0 && (
            <button
              className="pill"
              type="button"
              disabled={read.isPending}
              onClick={() => read.mutate(undefined)}
            >
              Mark all as read
            </button>
          )}
          {!items.length && <Empty>You’re all caught up.</Empty>}
          {items.length > 0 && (
            <ul className="notification-list">
              {items.map((item) => (
                <li key={item.id} className="row">
                  <span className="row-title">
                    {item.href ? (
                      <Link
                        to={item.href}
                        onClick={() => {
                          if (!item.readAt && !read.isPending) read.mutate(item.id)
                          close()
                        }}
                      >
                        {item.title}
                      </Link>
                    ) : (
                      item.title
                    )}
                    {item.lines?.map((line) => (
                      <small key={line}>{line}</small>
                    ))}
                    <small>
                      <time dateTime={item.createdAt}>
                        {dates.format(new Date(item.createdAt))}
                      </time>
                      {!item.href && ' · Activity unavailable'}
                    </small>
                  </span>
                  {!item.readAt && (
                    <button
                      className="pill"
                      type="button"
                      disabled={read.isPending}
                      aria-label={'Mark ' + item.title + ' as read'}
                      onClick={() => read.mutate(item.id)}
                    >
                      Mark read
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {inbox.hasNextPage && (
            <button
              className="pill"
              type="button"
              disabled={inbox.isFetching}
              onClick={() => void inbox.fetchNextPage()}
            >
              Load older notifications
            </button>
          )}
        </div>
      )}
      <Link className="pill" to="/settings/notifications" onClick={close}>
        Notification settings
      </Link>
    </Modal>
  )
}
