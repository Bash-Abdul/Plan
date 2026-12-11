import { useSearchParams } from 'react-router'
import { useWorkspace } from '../../features/workspace/workspace-context'
import { DateBar } from '../ui/planner-ui'
import { asDate, dateKey, shift } from './model'

export function accountDate(timezone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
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
  const { preferences } = useWorkspace()
  const days = datesInWeek(day, firstDay)
  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    asDate(date).toLocaleDateString(preferences.locale, options)
  const short = { day: 'numeric', month: 'short' } as const
  return (
    <div className="week-wrap">
      <DateBar
        label={format(days[0], short) + ' – ' + format(days[6], short)}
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
            <span>{format(date, { weekday: 'short' })}</span>
            <b>{asDate(date).getDate()}</b>
          </button>
        ))}
      </div>
    </div>
  )
}

export function usePlannerRecordLink() {
  const [params, setParams] = useSearchParams()
  const record = params.get('record') ?? ''
  const recordId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(record)
    ? record
    : undefined
  const clear = () => {
    if (!params.has('record')) return
    const next = new URLSearchParams(params)
    next.delete('record')
    setParams(next, { replace: true })
  }
  return { recordId, clear }
}
