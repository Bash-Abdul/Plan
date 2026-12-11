import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery } from '../../shared/api/planner-queries'
import { asDate, dateKey, fmt, shift, short } from '../../shared/planner/model'
import {
  datesInWeek,
  usePlannerDate,
  usePlannerRecordLink,
} from '../../shared/planner/planner-date'
import { Add, Card, DateBar, Empty, Segment } from '../../shared/ui/planner-ui'
import { useWorkspace } from '../workspace/workspace-context'
import { eventTime } from './calendar-api'
import type { CalendarEvent, CalendarPage } from './calendar-api'
import { EventEditor } from './event-editor'

type View = 'Month' | 'Week' | 'Day'

function calendarDays(day: string, view: View, firstDay: number): string[] {
  if (view === 'Day') return [day]
  if (view === 'Week') return datesInWeek(day, firstDay)
  const date = asDate(day)
  const first = day.slice(0, 7) + '-01'
  const start = datesInWeek(first, firstDay)[0]
  const nextMonth = dateKey(new Date(date.getFullYear(), date.getMonth() + 1, 1))
  const last = datesInWeek(shift(nextMonth, -1), firstDay)[6]
  const days: string[] = []
  for (let cursor = start; cursor <= last; cursor = shift(cursor, 1)) days.push(cursor)
  return days
}

export function Calendar() {
  const { day, today, setDay, firstDay } = usePlannerDate()
  const { preferences } = useWorkspace()
  const link = usePlannerRecordLink()
  const [view, setView] = useState<View>('Month')
  const [editor, edit] = useState<{ day: string; event?: CalendarEvent } | null>(null)
  const days = calendarDays(day, view, firstDay)
  const from = days[0]
  const to = shift(days[days.length - 1], 1)
  const query = usePlannerQuery<CalendarPage>(
    'calendar',
    '/calendar?' + new URLSearchParams({ from, to }),
  )
  const monthDays = calendarDays(day, 'Month', firstDay)
  const monthFrom = day.slice(0, 7) + '-01'
  const monthTo = dateKey(new Date(asDate(day).getFullYear(), asDate(day).getMonth() + 1, 1))
  const monthQuery = usePlannerQuery<CalendarPage>(
    'calendar',
    '/calendar?' +
      new URLSearchParams({ from: monthDays[0], to: shift(monthDays[monthDays.length - 1], 1) }),
    view !== 'Month',
  )
  const monthData = view === 'Month' ? query : monthQuery
  const highlights = (monthData.data?.events ?? [])
    .filter(
      (event) =>
        event.displayStart < monthTo &&
        event.displayEnd > monthFrom &&
        event.occurrenceState !== 'skipped',
    )
    .sort((a, b) => a.displayStart.localeCompare(b.displayStart))
  const upcomingHighlights = highlights.filter((event) => event.displayEnd > today)
  const highlighted = upcomingHighlights.length
    ? upcomingHighlights.slice(0, 5)
    : highlights.slice(-5)
  const editing = usePlannerQuery<CalendarEvent>(
    'calendar',
    '/calendar/events/' + (link.recordId ?? editor?.event?.id),
    Boolean(link.recordId ?? editor?.event?.id),
  )
  const events = (date: string) =>
    (query.data?.events ?? []).filter(
      (event) => event.displayStart <= date && event.displayEnd > date,
    )
  const tasks = (date: string) =>
    (query.data?.tasks ?? []).filter((task) => task.scheduledDate === date)
  const selectDay = (date: string) => {
    setDay(date)
    setView('Day')
  }
  function navigate(direction: number): void {
    if (view === 'Month') {
      const date = asDate(day)
      setDay(dateKey(new Date(date.getFullYear(), date.getMonth() + direction, 1)))
    } else setDay(shift(day, direction * (view === 'Week' ? 7 : 1)))
  }

  const linked = link.recordId ? events(day).find((event) => event.id === link.recordId) : undefined
  const editId = link.recordId ?? editor?.event?.id
  const closeEditor = () => {
    edit(null)
    link.clear()
  }

  return (
    <>
      <div className="pagehead">
        <h1>Calendar</h1>
        <Segment values={['Month', 'Week', 'Day']} value={view} onChange={setView} />
        <span className="subtle-add">
          <Add label="Add event" onClick={() => edit({ day })} />
        </span>
      </div>
      <DateBar
        label={
          view === 'Month'
            ? fmt(day, { month: 'long', year: 'numeric' })
            : view === 'Week'
              ? short(from) + ' – ' + short(shift(to, -1))
              : fmt(day, { weekday: 'long', day: 'numeric', month: 'long' })
        }
        previous={() => navigate(-1)}
        next={() => navigate(1)}
        reset={() => setDay(today)}
      />
      {query.isPending ? (
        <Loading label="Loading calendar…" />
      ) : !query.data ? (
        <RequestFailure error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          {query.error && <ErrorNotice error={query.error} />}
          {query.data.truncated && (
            <p role="status" className="meta">
              Some records are hidden in this range. Open a shorter period to see more.
            </p>
          )}
          <Card className="calendar-card">
            {view === 'Day' ? (
              <>
                {events(day).map((event) => (
                  <div key={event.id + (event.occurrenceDate ?? '')} className="row">
                    <button
                      className="row-title scheduled-link"
                      onClick={() => edit({ day, event })}
                    >
                      {event.title}
                      {event.occurrenceState === 'skipped' && ' · Skipped'}
                    </button>
                    <small>{eventTime(event, preferences.timezone)}</small>
                  </div>
                ))}
                {tasks(day).map((task) => (
                  <div key={task.id + (task.occurrenceDate ?? '')} className="row">
                    <Link className="row-title scheduled-link" to={'/tasks?date=' + day}>
                      {task.title}
                    </Link>
                    <small>{task.scheduledTime ?? 'Any time'}</small>
                  </div>
                ))}
                {!events(day).length && !tasks(day).length && (
                  <Empty>No events or scheduled tasks.</Empty>
                )}
              </>
            ) : (
              <div className="calendar-scroll">
                <div className="calendar-grid">
                  {days.slice(0, 7).map((date) => (
                    <div key={date} className="weekday">
                      {fmt(date, { weekday: 'short' })}
                    </div>
                  ))}
                  {days.map((date) => {
                    const datedEvents = events(date)
                    const datedTasks = tasks(date)
                    return (
                      <section
                        key={date}
                        className={
                          'calendar-cell' + (date.slice(0, 7) !== day.slice(0, 7) ? ' outside' : '')
                        }
                      >
                        <div className="cell-head">
                          <button
                            aria-label={'Open ' + short(date)}
                            className={date === day ? 'active' : ''}
                            onClick={() => selectDay(date)}
                          >
                            {asDate(date).getDate()}
                          </button>
                          <button
                            aria-label={'Add event on ' + short(date)}
                            onClick={() => edit({ day: date })}
                          >
                            +
                          </button>
                        </div>
                        {datedEvents.slice(0, 3).map((event) => (
                          <button
                            key={event.id + (event.occurrenceDate ?? '')}
                            className="event-chip blue"
                            onClick={() => edit({ day: date, event })}
                          >
                            {event.title}
                            {event.occurrenceState === 'skipped' && ' · Skipped'}
                          </button>
                        ))}
                        {datedTasks.slice(0, Math.max(0, 3 - datedEvents.length)).map((task) => (
                          <Link
                            key={task.id + (task.occurrenceDate ?? '')}
                            className="event-chip amber"
                            to={'/tasks?date=' + date}
                          >
                            {task.title}
                          </Link>
                        ))}
                        {datedEvents.length + datedTasks.length > 3 && (
                          <button className="more-events" onClick={() => selectDay(date)}>
                            +{datedEvents.length + datedTasks.length - 3} more
                          </button>
                        )}
                      </section>
                    )
                  })}
                </div>
              </div>
            )}
          </Card>
          <Card title="This month’s highlights" className="calendar-highlights section-gap">
            {monthData.isPending && <Loading label="Loading monthly highlights…" />}
            {monthData.error && <ErrorNotice error={monthData.error} />}
            {monthData.data &&
              (highlighted.length ? (
                highlighted.map((event) => (
                  <div className="row" key={event.id + ':' + (event.occurrenceDate ?? '')}>
                    <Link
                      className="row-title scheduled-link"
                      to={
                        '/calendar?' +
                        new URLSearchParams({
                          date: event.displayStart < monthFrom ? monthFrom : event.displayStart,
                          record: event.id,
                        })
                      }
                    >
                      {event.title}
                    </Link>
                    <small className="meta">
                      {short(event.displayStart < monthFrom ? monthFrom : event.displayStart)}
                    </small>
                  </div>
                ))
              ) : (
                <Empty>No events this month.</Empty>
              ))}
          </Card>
        </>
      )}
      {editor && !editor.event && <EventEditor day={editor.day} close={() => edit(null)} />}
      {editId && editing.data?.id === editId && (
        <EventEditor
          event={editing.data}
          occurrence={editor?.event ?? linked}
          day={editor?.day ?? day}
          close={closeEditor}
        />
      )}
      {editId && editing.isError && (
        <RequestFailure error={editing.error} retry={() => void editing.refetch()} />
      )}
    </>
  )
}
