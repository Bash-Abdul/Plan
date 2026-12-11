import { Check, Pencil } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ErrorNotice, Loading } from '../../app/feedback'
import { usePlannerQuery } from '../../shared/api/planner-queries'
import { shift } from '../../shared/planner/model'
import { Card, Empty } from '../../shared/ui/planner-ui'
import type { WorkoutPlan } from '../fitness/fitness-api'
import type { Meal } from '../groceries/grocery-api'
import type { MoneyPeriod } from '../money/money-api'
import type { RuleOccurrence } from '../rules/rule-api'
import { useModules } from '../workspace/workspace-api'
import { useWorkspace } from '../workspace/workspace-context'
import type { CalendarEvent, ScheduledTask } from './calendar-api'
import type { CalendarHoliday } from './calendar-holidays'

interface DayPlans {
  routines: RuleOccurrence[]
  workouts: WorkoutPlan[]
  meals: Meal[]
}

interface AgendaEntry {
  key: string
  kind: 'event' | 'task' | 'workout' | 'routine' | 'meal' | 'bill'
  title: ReactNode
  time: string | null
  allDay?: boolean
  complete?: boolean
  trailing?: ReactNode
}

export function CalendarDay({
  day,
  events,
  tasks,
  holidays,
  calendarPending,
  calendarUnavailable,
  editEvent,
}: {
  day: string
  events: CalendarEvent[]
  tasks: ScheduledTask[]
  holidays: CalendarHoliday[]
  calendarPending: boolean
  calendarUnavailable: boolean
  editEvent: (event: CalendarEvent) => void
}) {
  const { account, preferences } = useWorkspace()
  const modules = useModules(account.id).data?.modules
  const showBills = modules?.some(({ moduleId, enabled }) => moduleId === 'money' && enabled)
  const showPlans = modules?.some(
    ({ moduleId, enabled }) =>
      enabled && (moduleId === 'self-care' || moduleId === 'fitness' || moduleId === 'groceries'),
  )
  const plans = usePlannerQuery<DayPlans>('today', '/today?date=' + day, Boolean(showPlans))
  const money = usePlannerQuery<MoneyPeriod>(
    'money',
    '/money?' + new URLSearchParams({ from: day, to: shift(day, 1) }),
    Boolean(showBills),
  )
  const eventClock = new Intl.DateTimeFormat('en-GB', {
    timeZone: preferences.timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  const clock = new Intl.DateTimeFormat(preferences.locale, {
    timeZone: 'UTC',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
  const dateQuery = new URLSearchParams({ date: day })
  const editLink = (module: string, id: string, title: string) => (
    <Link
      className="edit"
      to={'/' + module + '?' + new URLSearchParams({ date: day, record: id })}
      aria-label={'Edit ' + title}
    >
      <Pencil size={15} aria-hidden="true" />
    </Link>
  )
  const entries: AgendaEntry[] = [
    ...events.map((event): AgendaEntry => ({
      key: 'event-' + event.id + (event.occurrenceDate ?? ''),
      kind: 'event',
      time:
        event.startsAt && event.displayStart === day
          ? eventClock.format(new Date(event.startsAt))
          : null,
      allDay: event.allDay,
      title: (
        <button type="button" className="calendar-agenda-title" onClick={() => editEvent(event)}>
          {event.title}
          {event.occurrenceState === 'skipped' && ' · Skipped'}
        </button>
      ),
    })),
    ...tasks.map((task): AgendaEntry => ({
      key: 'task-' + task.id + (task.occurrenceDate ?? ''),
      kind: 'task',
      time: task.scheduledTime,
      complete: task.completed,
      title: <Link to={'/tasks?' + dateQuery}>{task.title}</Link>,
      trailing: editLink('tasks', task.id, task.title),
    })),
    ...(showPlans ? (plans.data?.routines ?? []) : []).map((routine): AgendaEntry => ({
      key: 'routine-' + routine.id,
      kind: 'routine',
      time: routine.time,
      title: <Link to={'/self-care?' + dateQuery}>{routine.title}</Link>,
      trailing:
        routine.kind === 'routine' ? (
          <small className="calendar-agenda-count" title="Steps completed">
            {routine.steps.filter((step) => step.completed).length}/{routine.steps.length}
          </small>
        ) : (
          editLink('self-care', routine.id, routine.title)
        ),
    })),
    ...(showPlans ? (plans.data?.workouts ?? []) : []).map((workout): AgendaEntry => ({
      key: 'workout-' + workout.id,
      kind: 'workout',
      time: workout.time,
      complete: workout.logged,
      title: <Link to={'/fitness?' + dateQuery}>{workout.title}</Link>,
      trailing: editLink('fitness', workout.id, workout.title),
    })),
    ...(showPlans ? (plans.data?.meals ?? []) : []).map((meal): AgendaEntry => ({
      key: 'meal-' + meal.id,
      kind: 'meal',
      time: null,
      title: <Link to={'/groceries?' + dateQuery}>{meal.title}</Link>,
    })),
    ...(showBills ? (money.data?.entries ?? []) : [])
      .filter(({ kind }) => kind === 'bill')
      .map((bill): AgendaEntry => ({
        key: 'bill-' + bill.id,
        kind: 'bill',
        time: null,
        complete: bill.paid,
        title: <Link to={'/money?' + dateQuery}>{bill.title}</Link>,
      })),
  ]
  entries.sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'))
  const loading =
    calendarPending || (showPlans && plans.isPending) || (showBills && money.isPending)
  const failed = (showPlans && plans.error) || (showBills && money.error)

  return (
    <Card className="calendar-card calendar-agenda">
      {failed && <ErrorNotice error={failed} message="Some scheduled items could not be loaded." />}
      {loading && <Loading label="Loading scheduled items…" />}
      {showBills && money.data?.truncated && (
        <p className="muted">Some bills are hidden by the display limit.</p>
      )}
      {!loading && !calendarUnavailable && !failed && !entries.length && !holidays.length && (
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
      {entries.map(({ key, kind, time, allDay, complete, title, trailing }) => (
        <div className="row calendar-agenda-row" key={key}>
          <small className="calendar-agenda-time">
            {time
              ? clock.format(new Date('2000-01-01T' + time + 'Z'))
              : allDay
                ? 'All day'
                : 'Any time'}
          </small>
          {complete === undefined ? (
            <span className="calendar-agenda-dot" data-kind={kind} aria-hidden="true" />
          ) : (
            <span
              className={'calendar-agenda-status' + (complete ? ' is-complete' : '')}
              role="img"
              aria-label={
                kind === 'bill'
                  ? complete
                    ? 'Paid'
                    : 'Unpaid'
                  : complete
                    ? 'Completed'
                    : 'Incomplete'
              }
            >
              {complete && <Check size={13} strokeWidth={2.5} aria-hidden="true" />}
            </span>
          )}
          <span className="row-title">{title}</span>
          {trailing}
        </div>
      ))}
    </Card>
  )
}
