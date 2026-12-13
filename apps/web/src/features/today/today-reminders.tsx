import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Bell } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorNotice } from '../../app/feedback'
import { api, apiVoid } from '../../shared/api/client'
import { accountDate } from '../../shared/planner/planner-date'
import { Card, Empty } from '../../shared/ui/planner-ui'
import { NotificationCenter } from '../notifications/notification-center'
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

export function TodayReminders({ day, enabled }: { day: string; enabled: ReadonlySet<string> }) {
  const { preferences } = useWorkspace()
  const [open, setOpen] = useState(false)
  const inbox = useTodayInbox()
  const reminders = (inbox.data?.items ?? [])
    .flatMap((notice) =>
      notice.href &&
      enabled.has(notice.href.split(/[/?]/)[1]) &&
      accountDate(preferences.timezone, new Date(notice.createdAt)) === day
        ? [{ id: notice.id, title: notice.title, href: notice.href }]
        : [],
    )
    .slice(0, 4)
  if (inbox.data && !inbox.error && !reminders.length) return null

  return (
    <Card
      title="Reminders"
      className="today-card today-reminders"
      action={
        <button
          className="today-text-action"
          type="button"
          aria-label="Open reminder inbox"
          onClick={() => setOpen(true)}
        >
          Inbox <ArrowRight size={15} aria-hidden="true" />
        </button>
      }
    >
      {inbox.error && <ErrorNotice error={inbox.error} />}
      {inbox.isPending && (
        <p className="meta" role="status">
          Loading reminders…
        </p>
      )}
      {inbox.data && !reminders.length && <Empty>No reminders for this day.</Empty>}
      {reminders.map((item) => (
        <div className="row" key={item.id}>
          <Bell size={16} aria-hidden="true" />
          <Link className="row-title scheduled-link" to={item.href}>
            {item.title}
          </Link>
        </div>
      ))}
      {open && <NotificationCenter close={() => setOpen(false)} />}
    </Card>
  )
}
