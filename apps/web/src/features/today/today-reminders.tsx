import { useQuery } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorNotice } from '../../app/feedback'
import { api } from '../../shared/api/client'
import { accountDate } from '../../shared/planner/planner-date'
import { Card, Empty } from '../../shared/ui/planner-ui'
import { NotificationCenter } from '../notifications/notification-center'
import type { InboxPage } from '../notifications/notification-center'
import { useWorkspace } from '../workspace/workspace-context'

export function TodayReminders({ day, enabled }: { day: string; enabled: ReadonlySet<string> }) {
  const { account, preferences } = useWorkspace()
  const [open, setOpen] = useState(false)
  const inbox = useQuery({
    queryKey: ['account', account.id, 'notifications', 'dashboard', [...enabled].sort()],
    queryFn: ({ signal }) =>
      api<InboxPage>('/notifications?limit=20', { accountId: account.id, signal }),
    refetchInterval: 45_000,
    refetchIntervalInBackground: false,
  })
  const reminders = (inbox.data?.items ?? [])
    .flatMap((notice) =>
      notice.href &&
      enabled.has(notice.href.split(/[/?]/)[1]) &&
      accountDate(preferences.timezone, new Date(notice.createdAt)) === day
        ? [{ id: notice.id, title: notice.title, href: notice.href }]
        : [],
    )
    .slice(0, 4)
  return (
    <Card
      title="Reminders"
      action={
        <button
          className="round planner-quiet-icon"
          type="button"
          title="Open reminder inbox"
          aria-label="Open reminder inbox"
          onClick={() => setOpen(true)}
        >
          <Bell size={16} aria-hidden="true" />
        </button>
      }
    >
      {inbox.error && <ErrorNotice error={inbox.error} />}
      {inbox.isPending && (
        <p className="meta" role="status">
          Loading reminders…
        </p>
      )}
      {inbox.data && !reminders.length && <Empty>No recent reminders for this day.</Empty>}
      {reminders.map((item) => (
        <div className="row planner-list-row" key={item.id}>
          <Link className="row-title scheduled-link" to={item.href}>
            {item.title}
          </Link>
        </div>
      ))}
      {open && <NotificationCenter close={() => setOpen(false)} />}
    </Card>
  )
}
