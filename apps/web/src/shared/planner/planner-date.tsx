import { useSearchParams } from 'react-router'
import { useWorkspace } from '../../features/workspace/workspace-context'
import { DateBar } from '../ui/planner-ui'
import { asDate, dateKey, fmt, shift, short } from './model'

export function accountDate(timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  return ['year', 'month', 'day']
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join('-')
}

export function usePlannerDate() {
  const { preferences } = useWorkspace()
  const [params, setParams] = useSearchParams()
  const today = accountDate(preferences.timezone)
  const value = params.get('date')
  const day =
    value && /^\d{4}-\d{2}-\d{2}$/.test(value) && dateKey(asDate(value)) === value ? value : today
  const setDay = (next: string) => {
    if (next === day) return
    setParams((current) => {
      const copy = new URLSearchParams(current)
      if (next === today) copy.delete('date')
      else copy.set('date', next)
      return copy
    })
  }
  return { day, today, setDay, firstDay: preferences.firstDayOfWeek }
}

export function datesInWeek(day: string, firstDay: number): string[] {
  const index = (asDate(day).getDay() - firstDay + 7) % 7
  return Array.from({ length: 7 }, (_, i) => shift(day, i - index))
}

export function PlannerWeek({ day, today, setDay, firstDay }: ReturnType<typeof usePlannerDate>) {
  const days = datesInWeek(day, firstDay)
  return (
    <div className="week-wrap">
      <DateBar
        label={short(days[0]) + ' – ' + short(days[6])}
        previous={() => setDay(shift(day, -7))}
        next={() => setDay(shift(day, 7))}
        reset={() => setDay(today)}
      />
      <div className="week-strip">
        {days.map((date) => (
          <button
            key={date}
            type="button"
            aria-pressed={date === day}
            className={date === day ? 'active' : ''}
            onClick={() => setDay(date)}
          >
            <span>{fmt(date, { weekday: 'short' })}</span>
            <b>{asDate(date).getDate()}</b>
          </button>
        ))}
      </div>
    </div>
  )
}
