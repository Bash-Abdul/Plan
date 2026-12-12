import { Check, Pencil } from 'lucide-react'
import { Link } from 'react-router'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerWrite } from '../../shared/api/planner-queries'
import { Card, Empty, Toggle } from '../../shared/ui/planner-ui'
import { useWorkspace } from '../workspace/workspace-context'
import type { CalendarHoliday } from './calendar-holidays'
import { activityLabels, scheduledTaskToggle } from './schedule-api'
import type { ScheduledActivity } from './schedule-api'

export function CalendarDay({
  day,
  entries,
  holidays,
  pending,
  error,
  retry,
  editEvent,
}: {
  day: string
  entries: ScheduledActivity[]
  holidays: CalendarHoliday[]
  pending: boolean
  error: unknown
  retry: () => void
  editEvent: (item: ScheduledActivity) => void
}) {
  const { preferences } = useWorkspace()
  const tasks = usePlannerWrite('tasks')
  const clock = new Intl.DateTimeFormat(preferences.locale, {
    timeZone: 'UTC',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })

  return (
    <Card className="calendar-card calendar-agenda">
      {error ? <RequestFailure error={error} retry={retry} /> : null}
      {tasks.error && <ErrorNotice error={tasks.error} />}
      {pending && <Loading label="Loading scheduled items…" />}
      {!pending && !error && !entries.length && !holidays.length && (
        <Empty>Nothing scheduled for this day.</Empty>
      )}
      {holidays.map((holiday) => (
        <div className="row calendar-agenda-row" key={holiday.title}>
          <small className="calendar-agenda-time">All day</small>
          <span className="calendar-agenda-dot" data-kind="holiday" aria-hidden="true" />
          <span className="row-title">{holiday.title}</span>
          <small className="calendar-agenda-count">{holiday.kind}</small>
        </div>
      ))}
      {entries.map((entry) => {
        const { key, kind, time, title, href, progress, state } = entry
        const timed = time && entry.date === day
        const completed = state === 'completed' || state === 'paid'
        const toggleable = entry.actions.includes('toggle-task')
        const marked = kind === 'bill' || kind === 'workout' || kind === 'review'
        const type = entry.deadline ? 'Deadline' : activityLabels[kind]
        return (
          <div className="row calendar-agenda-row" key={key}>
            <small className="calendar-agenda-time">
              {timed
                ? clock.format(new Date('2000-01-01T' + time + 'Z'))
                : kind === 'event'
                  ? entry.startsAt
                    ? 'Ongoing'
                    : 'All day'
                  : 'Any time'}
            </small>
            {toggleable ? (
              <fieldset disabled={tasks.isPending}>
                <Toggle
                  label={(completed ? 'Reopen ' : 'Complete ') + title}
                  value={completed}
                  onClick={() => tasks.mutate(scheduledTaskToggle(entry))}
                />
              </fieldset>
            ) : marked ? (
              <span
                className={'calendar-agenda-status' + (completed ? ' is-complete' : '')}
                role="img"
                aria-label={
                  kind === 'bill'
                    ? completed
                      ? 'Paid'
                      : 'Unpaid'
                    : completed
                      ? 'Completed'
                      : 'Incomplete'
                }
              >
                {completed && <Check size={13} strokeWidth={2.5} aria-hidden="true" />}
              </span>
            ) : (
              <span className="calendar-agenda-dot" data-kind={kind} aria-hidden="true" />
            )}
            <span className="row-title">
              {kind === 'event' ? (
                <button
                  type="button"
                  className="calendar-agenda-title"
                  onClick={() => editEvent(entry)}
                >
                  {title}
                </button>
              ) : (
                <Link
                  to={
                    entry.domain === 'tasks' ? '/tasks?date=' + (entry.occurrenceDate ?? day) : href
                  }
                >
                  {title}
                </Link>
              )}
              {(entry.deadline || ['bill', 'shopping', 'review', 'commitment'].includes(kind)) && (
                <small className="calendar-agenda-count">{type}</small>
              )}
            </span>
            {progress ? (
              <small className="calendar-agenda-count">
                {progress.completed}/{progress.total}
              </small>
            ) : (
              ['task', 'deadline', 'workout'].includes(kind) && (
                <Link className="edit" to={href} aria-label={'Edit ' + title}>
                  <Pencil size={15} aria-hidden="true" />
                </Link>
              )
            )}
          </div>
        )
      })}
    </Card>
  )
}
