import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery } from '../../shared/api/planner-queries'
import { asDate, dateKey, fmt, shift, short } from '../../shared/planner/model'
import {
  datesInWeek,
  usePlannerDate,
  usePlannerRecordLink,
} from '../../shared/planner/planner-date'
import { Add, Card, DateBar, Empty, Segment } from '../../shared/ui/planner-ui'
import type { CalendarEvent, CalendarPage } from './calendar-api'
import { CalendarDay } from './calendar-day'
import { holidayRegions, holidaysInRange, readHolidayRegion } from './calendar-holidays'
import { calendarList } from './calendar-list'
import { MODULES } from '../workspace/workspace-api'
import { activityLabels } from './schedule-api'
import type { SchedulePage } from './schedule-api'
import { EventEditor } from './event-editor'
import './calendar-day.css'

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
  const link = usePlannerRecordLink()
  const [params, setParams] = useSearchParams()
  const selectedView = params.get('view')
  const hiddenDomains = new Set(params.get('hide')?.split(',') ?? [])
  const view = selectedView === 'day' ? 'Day' : selectedView === 'week' ? 'Week' : 'Month'
  const holidayRegion = readHolidayRegion(params.get('holidays'))
  const [editor, edit] = useState<{ day: string; event?: CalendarEvent } | null>(null)
  const days = calendarDays(day, view, firstDay)
  const from = days[0]
  const to = shift(days[days.length - 1], 1)
  const holidays = holidaysInRange(from, to, holidayRegion)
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
    view === 'Week',
  )
  const monthData = view === 'Month' ? query : monthQuery
  const monthEvents = (monthData.data?.events ?? []).filter(
    (event) =>
      event.displayStart < monthTo &&
      event.displayEnd > monthFrom &&
      event.occurrenceState !== 'skipped' &&
      !hiddenDomains.has('calendar'),
  )
  const highlighted =
    view === 'Day'
      ? []
      : calendarList(
          monthEvents,
          holidaysInRange(monthFrom, monthTo, holidayRegion),
          monthFrom,
          params.get('holidays'),
        )
  const editing = usePlannerQuery<CalendarEvent>(
    'calendar',
    '/calendar/events/' + (link.recordId ?? editor?.event?.id),
    Boolean(link.recordId ?? editor?.event?.id),
  )
  const events = (date: string) =>
    (query.data?.events ?? []).filter(
      (event) => event.displayStart <= date && event.displayEnd > date,
    )
  const schedule = usePlannerQuery<SchedulePage>(
    'schedule',
    '/schedule?' + new URLSearchParams({ from, to }),
  )
  const activities = (date: string) =>
    (schedule.data?.items ?? []).filter(
      (item) => item.date <= date && item.endDate > date && !hiddenDomains.has(item.domain),
    )
  function toggleDomain(domain: string): void {
    if (hiddenDomains.has(domain)) hiddenDomains.delete(domain)
    else hiddenDomains.add(domain)
    const next = new URLSearchParams(params)
    if (hiddenDomains.size) next.set('hide', [...hiddenDomains].sort().join(','))
    else next.delete('hide')
    setParams(next)
  }
  function changeView(nextView: View, selectedDay = day): void {
    if (nextView === view && selectedDay === day) return
    const next = new URLSearchParams(params)
    if (nextView === 'Month') next.delete('view')
    else next.set('view', nextView.toLowerCase())
    if (selectedDay === today) next.delete('date')
    else next.set('date', selectedDay)
    setParams(next)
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
    <div className={view === 'Day' ? 'calendar-day-view' : undefined}>
      <div className="pagehead">
        <h1>Calendar</h1>
        <Segment values={['Month', 'Week', 'Day']} value={view} onChange={changeView} />
        {view === 'Day' ? (
          <button className="pill primary" type="button" onClick={() => edit({ day })}>
            <span aria-hidden="true">+</span> Add event
          </button>
        ) : (
          <span className="subtle-add">
            <Add label="Add event" onClick={() => edit({ day })} />
          </span>
        )}
      </div>
      <div className="calendar-date-controls">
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
        {schedule.data && (
          <details className="calendar-domain-filter">
            <summary className="pill">Calendar filters</summary>
            <fieldset>
              <legend>Show in Calendar</legend>
              {schedule.data.domains.map((domain) => (
                <label key={domain}>
                  <input
                    type="checkbox"
                    checked={!hiddenDomains.has(domain)}
                    onChange={() => toggleDomain(domain)}
                  />
                  {MODULES[domain]}
                </label>
              ))}
            </fieldset>
          </details>
        )}
        <label className="calendar-holiday-setting">
          Holidays
          <select
            value={holidayRegion}
            onChange={(event) => {
              const next = new URLSearchParams(params)
              if (event.target.value === holidayRegions[0].value) next.delete('holidays')
              else next.set('holidays', event.target.value)
              setParams(next)
            }}
          >
            {holidayRegions.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {query.isPending ? (
        view !== 'Day' && <Loading label="Loading calendar…" />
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
          {view !== 'Day' && (
            <Card className="calendar-card">
              <div className="calendar-scroll">
                <div className="calendar-grid">
                  {days.slice(0, 7).map((date) => (
                    <div key={date} className="weekday">
                      {fmt(date, { weekday: 'short' })}
                    </div>
                  ))}
                  {days.map((date) => {
                    const datedActivities = activities(date)
                    const datedHolidays = holidays.filter((holiday) => holiday.date === date)
                    const plannerSlots = Math.max(0, 3 - datedHolidays.length)
                    const overflow = datedHolidays.length + datedActivities.length - 3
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
                            onClick={() => changeView('Day', date)}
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
                        {datedHolidays.slice(0, 3).map((holiday) => (
                          <button
                            key={holiday.title}
                            type="button"
                            className="event-chip calendar-holiday-chip"
                            title={holiday.kind}
                            onClick={() => changeView('Day', date)}
                          >
                            {holiday.title}
                          </button>
                        ))}
                        {datedActivities.slice(0, plannerSlots).map((item) => (
                          <Link
                            key={item.key}
                            className={'event-chip schedule-chip schedule-chip-' + item.domain}
                            title={activityLabels[item.kind] + ': ' + item.title}
                            to={item.href}
                          >
                            {item.deadline ? 'Due · ' : ''}
                            {item.title}
                          </Link>
                        ))}
                        {overflow > 0 && (
                          <button className="more-events" onClick={() => changeView('Day', date)}>
                            +{overflow} more
                          </button>
                        )}
                      </section>
                    )
                  })}
                </div>
              </div>
            </Card>
          )}
          {view !== 'Day' && (
            <Card title="This month’s highlights" className="calendar-highlights section-gap">
              {monthData.isPending && <Loading label="Loading monthly highlights…" />}
              {monthData.error && <ErrorNotice error={monthData.error} />}
              {highlighted.length > 0 ? (
                <div className="calendar-highlights-list">
                  {highlighted.map((entry) => (
                    <div className="row" key={entry.key}>
                      <span
                        className="calendar-agenda-dot"
                        data-kind={entry.holiday ? 'holiday' : 'event'}
                        aria-hidden="true"
                      />
                      <Link className="row-title scheduled-link" to={entry.href}>
                        {entry.title}
                      </Link>
                      <small className="meta">{short(entry.date)}</small>
                    </div>
                  ))}
                </div>
              ) : (
                monthData.data && <Empty>No events or holidays this month.</Empty>
              )}
            </Card>
          )}
        </>
      )}
      {schedule.data?.truncated && (
        <p className="muted" role="status">
          Some activities are hidden by the display limit. Select a shorter period.
        </p>
      )}
      {view !== 'Day' && schedule.isPending && <Loading label="Loading schedule…" />}
      {view !== 'Day' && schedule.error && (
        <RequestFailure error={schedule.error} retry={() => void schedule.refetch()} />
      )}
      {view === 'Day' && (
        <CalendarDay
          day={day}
          entries={activities(day)}
          holidays={holidays}
          pending={schedule.isPending}
          error={schedule.error}
          retry={() => void schedule.refetch()}
          editEvent={(item) => {
            const event = events(day).find(
              (entry) =>
                entry.id === item.sourceId &&
                (entry.occurrenceDate ?? null) === item.occurrenceDate,
            )
            if (event) edit({ day, event })
            else
              setParams((current) => {
                const next = new URLSearchParams(current)
                next.set('record', item.sourceId)
                return next
              })
          }}
        />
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
    </div>
  )
}
