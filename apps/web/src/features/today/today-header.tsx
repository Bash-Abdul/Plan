import { CalendarDays, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react'
import { Link } from 'react-router'
import todaySun from '../../assets/today-sun.webp'
import { asDate, shift } from '../../shared/planner/model'
import { datesInWeek } from '../../shared/planner/planner-date'
import type { usePlannerDate } from '../../shared/planner/planner-date'
import { calendarDayHref } from '../calendar/calendar-list'
import { useWorkspace } from '../workspace/workspace-context'
import { useTodayInbox, useTodayNoticeRead } from './today-reminders'

export function TodayHeader({ date }: { date: ReturnType<typeof usePlannerDate> }) {
  const { account, preferences } = useWorkspace()
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: preferences.timezone,
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(new Date()),
  )
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const name = account.name.trim().split(/\s+/)[0]
  const selectedToday = date.day === date.today
  const format = (day: string, options: Intl.DateTimeFormatOptions) =>
    asDate(day).toLocaleDateString(preferences.locale, options)
  return (
    <div className="today-header">
      <div className="today-greeting">
        <div>
          <h1>
            {selectedToday
              ? name
                ? greeting + ', ' + name + '.'
                : greeting + '.'
              : format(date.day, { weekday: 'long' })}
          </h1>
          <time dateTime={date.day}>
            {format(date.day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </time>
        </div>
        <img className="today-sun" src={todaySun} width={108} height={108} alt="" />
      </div>
      <div className="today-week" role="group" aria-label="Choose a day">
        <button
          className="today-week-arrow"
          type="button"
          aria-label="Previous period"
          onClick={() => date.setDay(shift(date.day, -7))}
        >
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        {datesInWeek(date.day, date.firstDay).map((day) => (
          <button
            key={day}
            type="button"
            className="today-week-day"
            aria-pressed={day === date.day}
            aria-current={day === date.today ? 'date' : undefined}
            aria-label={format(day, { weekday: 'long', day: 'numeric', month: 'long' })}
            onClick={() => date.setDay(day)}
          >
            <span>{format(day, { weekday: 'short' })}</span>
            <strong>{format(day, { day: 'numeric' })}</strong>
            <span>{format(day, { month: 'short' })}</span>
          </button>
        ))}
        <button
          className="today-week-arrow"
          type="button"
          aria-label="Next period"
          onClick={() => date.setDay(shift(date.day, 7))}
        >
          <ChevronRight size={22} aria-hidden="true" />
        </button>
        {!selectedToday && (
          <button
            className="today-week-reset"
            type="button"
            onClick={() => date.setDay(date.today)}
          >
            Back to today
          </button>
        )}
      </div>
    </div>
  )
}

export function TodayBriefing({
  day,
  planned,
  unfinished,
  upcoming,
  calendar,
  holidays,
  canAddTask,
  addTask,
}: {
  day: string
  planned: number
  unfinished: number
  upcoming?: string
  calendar: boolean
  holidays: string | null
  canAddTask: boolean
  addTask: () => void
}) {
  const inbox = useTodayInbox()
  const read = useTodayNoticeRead()
  const briefing = inbox.data?.items.find(
    ({ title, href, lines }) =>
      title === 'Your morning briefing' &&
      href?.startsWith('/today?') &&
      new URLSearchParams(href.split('?')[1]).get('date') === day &&
      lines?.length,
  )
  const pace =
    planned >= 5
      ? 'It’s a full day. Take a look at what’s ahead and decide what needs your time first.'
      : planned
        ? 'You have a few things planned. Take a moment to check how they fit together.'
        : 'The day is looking clear. Make time for something you’d like to get to.'
  const followUp = unfinished
    ? unfinished === 1
      ? ' There’s one unfinished item you can pick up when you’re ready.'
      : ' You can review your unfinished items and choose what to pick up next.'
    : upcoming
      ? ' Next up: ' + upcoming + '.'
      : ''
  return (
    <section className="today-briefing" aria-label="Daily briefing">
      <Sparkles size={38} strokeWidth={1.2} aria-hidden="true" />
      <div className="today-briefing-copy">
        <h2>{briefing?.title ?? 'Your day at a glance'}</h2>
        <p>{pace + followUp}</p>
      </div>
      <div className="today-actions">
        {calendar ? (
          <Link to={calendarDayHref(day, holidays)} className="pill primary">
            <CalendarDays size={17} aria-hidden="true" />
            Plan my day
          </Link>
        ) : canAddTask ? (
          <button type="button" className="pill primary" onClick={addTask}>
            Add a task
          </button>
        ) : (
          <Link className="pill primary" to="/settings/profile#capabilities">
            Choose modules
          </Link>
        )}
        {briefing && !briefing.readAt && (
          <button
            type="button"
            className="pill today-outline"
            disabled={read.isPending}
            onClick={() => read.mutate(briefing.id)}
          >
            Mark as read
          </button>
        )}
        {read.isError && <p role="alert">Couldn’t mark the briefing as read. Try again.</p>}
      </div>
    </section>
  )
}
