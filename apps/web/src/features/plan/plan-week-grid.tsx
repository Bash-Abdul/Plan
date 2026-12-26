import type { CSSProperties, ReactElement } from 'react'
import type { CalendarHoliday } from '../calendar/calendar-holidays'
import { useNavigation, useSearchParams, Link } from 'react-router'
import { activityIcons } from '../calendar/activity-icon'
import { activityLabels } from '../calendar/schedule-api'
import type { ScheduledActivity, ScheduleKind } from '../calendar/schedule-api'
import { asDate } from '../../shared/planner/model'
import { accountDate } from '../../shared/planner/planner-date'
import type { ModuleId, ModuleSetting } from '../workspace/workspace-api'
import { useWorkspace } from '../workspace/workspace-context'

const filters: { id: string; label: string; kinds: ScheduleKind[]; modules: ModuleId[] }[] = [
  { id: 'tasks', label: 'Tasks', kinds: ['task'], modules: ['tasks'] },
  {
    id: 'routines',
    label: 'Routines & habits',
    kinds: ['routine', 'habit', 'activity'],
    modules: ['self-care', 'rules'],
  },
  { id: 'workouts', label: 'Workouts', kinds: ['workout'], modules: ['fitness'] },
  { id: 'events', label: 'Appointments & events', kinds: ['event'], modules: ['calendar'] },
  {
    id: 'deadlines',
    label: 'Deadlines & bills',
    kinds: ['deadline', 'bill'],
    modules: ['tasks', 'money'],
  },
  {
    id: 'other',
    label: 'Other plans',
    kinds: ['commitment', 'shopping', 'meal', 'review'],
    modules: ['rules', 'groceries', 'notebook'],
  },
]
const group = (item: ScheduledActivity): string | undefined =>
  filters.find(({ kinds }) => kinds.includes(item.kind))?.id
export const isDeadline = (item: ScheduledActivity): boolean =>
  item.kind === 'deadline' || item.kind === 'bill'
export const isRoutine = (item: ScheduledActivity): boolean => group(item) === 'routines'
export const completed = (item: ScheduledActivity): boolean =>
  item.state === 'completed' || item.state === 'paid'

function usePlanFilters() {
  const [params, setParams] = useSearchParams()
  const { location } = useNavigation()
  const pending = location?.pathname.replace(/\/$/, '') === '/plan' ? location.search : undefined
  const selected = pending === undefined ? params : new URLSearchParams(pending)
  const hidden = new Set(selected.get('filter')?.split(',') ?? [])
  return {
    hidden,
    toggle(id: string): void {
      if (hidden.has(id)) hidden.delete(id)
      else hidden.add(id)
      const next = new URLSearchParams(selected)
      if (hidden.size) next.set('filter', [...hidden].sort().join(','))
      else next.delete('filter')
      setParams(next)
    },
  }
}

export function PlanFilters({ modules }: { modules: ModuleSetting[] }): ReactElement {
  const { hidden, toggle } = usePlanFilters()
  const enabled = new Set(
    modules.filter((module) => module.enabled).map(({ moduleId }) => moduleId),
  )
  const options = filters.filter(({ modules: domains }) => domains.some((id) => enabled.has(id)))
  return (
    <fieldset className="plan-filters" hidden={!options.length}>
      <legend>Filters</legend>
      <div>
        {options.map(({ id, label }) => (
          <label key={id}>
            <input type="checkbox" checked={!hidden.has(id)} onChange={() => toggle(id)} />
            <span aria-hidden="true" className="plan-filter-dot" data-tone={id} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function PlanActivityLink({
  item,
  time,
}: {
  item: ScheduledActivity
  time?: string
}): ReactElement {
  const Icon = activityIcons[item.kind]
  return (
    <Link
      className="plan-activity"
      data-tone={group(item)}
      data-done={completed(item)}
      to={item.href}
      aria-label={[
        item.title,
        item.payment?.automatic ? 'Automatic payment' : activityLabels[item.kind],
        time,
      ]
        .filter(Boolean)
        .join(', ')}
      title={[item.title, item.payment?.automatic && 'Automatic payment', time]
        .filter(Boolean)
        .join(' · ')}
    >
      <Icon size={15} aria-hidden="true" />
      <span>
        <b>{item.title}</b>
        {time && <small>{time}</small>}
      </span>
    </Link>
  )
}

const minutes = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
const hourLabel = (hour: number): string => String(hour).padStart(2, '0') + ':00'
const dayItems = (items: ScheduledActivity[], day: string): ScheduledActivity[] =>
  items.filter((item) => item.date <= day && item.endDate > day)

type TimedBlock = { item: ScheduledActivity; start: number; end: number; label: string }
function timedBlocks(items: ScheduledActivity[], day: string, zone: string): TimedBlock[] {
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  return dayItems(items, day)
    .flatMap((item) => {
      if (!item.time) return []
      const end = item.endsAt ? new Date(item.endsAt) : null
      const endDate = end ? accountDate(zone, end) : item.date
      if (endDate < day) return []
      const start = item.date === day ? minutes(item.time) : 0
      const endTime = end ? clock.format(end) : null
      const stop = endTime && endDate === day ? minutes(endTime) : endDate > day ? 1440 : start
      if (end && stop === 0 && start === 0 && endDate !== item.date) return []
      return [
        {
          item,
          start,
          end: Math.max(start, stop),
          label: item.time + (endTime ? '–' + endTime : ''),
        },
      ]
    })
    .sort((a, b) => a.start - b.start)
}

const minimumBlockMinutes = 60

function positionBlocks(blocks: TimedBlock[]) {
  const positioned: (TimedBlock & { lane: number; columns: number })[] = []
  const lanes: number[] = []
  let groupStart = 0
  for (const block of blocks) {
    if (lanes.every((end) => end <= block.start)) {
      for (const previous of positioned.slice(groupStart)) previous.columns = lanes.length
      groupStart = positioned.length
      lanes.length = 0
    }
    const free = lanes.findIndex((end) => end <= block.start)
    const lane = free === -1 ? lanes.length : free
    lanes[lane] = Math.min(1440, Math.max(block.end, block.start + minimumBlockMinutes))
    positioned.push({ ...block, lane, end: lanes[lane], columns: 1 })
  }
  for (const previous of positioned.slice(groupStart)) previous.columns = lanes.length
  return positioned
}

export function PlanWeekGrid({
  days,
  day,
  today,
  select,
  items,
  holidays,
}: {
  days: string[]
  day: string
  today: string
  select: (day: string) => void
  items: ScheduledActivity[]
  holidays: CalendarHoliday[]
}): ReactElement {
  const { preferences } = useWorkspace()
  const { hidden } = usePlanFilters()
  const visible = items.filter((item) => !hidden.has(group(item) ?? ''))
  const timed = days.map((date) => positionBlocks(timedBlocks(visible, date, preferences.timezone)))
  const bounds = timed.flat()
  const firstHour = Math.min(7, ...bounds.map(({ start }) => Math.floor(start / 60)))
  const lastHour = Math.max(22, ...bounds.map(({ end }) => Math.ceil(end / 60)))
  const rows = Array.from({ length: lastHour - firstHour }, (_, i) => hourLabel(firstHour + i))
  const windowMinutes = rows.length * 60
  const formatDay = (date: string, options: Intl.DateTimeFormatOptions) =>
    asDate(date).toLocaleDateString(preferences.locale, options)
  const bands = [
    {
      label: 'All day',
      holidays: true,
      include: (item: ScheduledActivity) => item.kind === 'event' && !item.time,
    },
    {
      label: 'Any time',
      include: (item: ScheduledActivity) =>
        item.kind !== 'event' && !item.time && !isDeadline(item),
    },
    { label: 'Due', include: isDeadline },
  ]
  const columns = (date: string, include: (item: ScheduledActivity) => boolean) =>
    dayItems(visible, date).filter(include)
  const dayHeading = (date: string) => (
    <button
      type="button"
      key={date}
      aria-current={date === today ? 'date' : undefined}
      aria-pressed={date === day}
      onClick={() => select(date)}
      aria-label={formatDay(date, { weekday: 'long', day: 'numeric', month: 'long' })}
    >
      <b>{formatDay(date, { weekday: 'short' })}</b>
      <span>{formatDay(date, { day: 'numeric', month: 'short' })}</span>
    </button>
  )
  const showHolidays = !hidden.has('events') && holidays.length > 0
  const holidayLabels = (date: string) =>
    showHolidays &&
    holidays
      .filter((holiday) => holiday.date === date)
      .map(({ title, kind }) => (
        <span className="plan-activity" data-tone="events" key={title}>
          <b>{title}</b>
          <small>{kind}</small>
        </span>
      ))
  return (
    <>
      <div className="plan-grid-desktop" role="region" aria-label="Weekly schedule">
        <div className="plan-grid-head">
          <span />
          {days.map(dayHeading)}
        </div>
        {bands.map(
          (band) =>
            (visible.some(band.include) || (band.holidays && showHolidays)) && (
              <div className="plan-day-band" key={band.label}>
                <span>{band.label}</span>
                {days.map((date) => (
                  <div key={date}>
                    {columns(date, band.include).map((item) => (
                      <PlanActivityLink key={item.key} item={item} />
                    ))}
                    {band.holidays && holidayLabels(date)}
                  </div>
                ))}
              </div>
            ),
        )}
        <div className="plan-grid-time" style={{ '--hour-count': rows.length } as CSSProperties}>
          <div className="plan-times" aria-hidden="true">
            {rows.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
          {timed.map((blocks, index) => (
            <div className="plan-hour-column" key={days[index]}>
              {blocks.map(({ item, start, end, lane, columns: count, label }) => (
                <div
                  key={item.key}
                  className="plan-timed-entry"
                  data-compact={end - start < 85 || count > 1}
                  data-overlap={count > 1}
                  style={{
                    top: ((start - firstHour * 60) / windowMinutes) * 100 + '%',
                    height: ((end - start) / windowMinutes) * 100 + '%',
                    left: (lane / count) * 100 + '%',
                    width: 100 / count + '%',
                  }}
                >
                  <PlanActivityLink item={item} time={label} />
                </div>
              ))}
            </div>
          ))}
        </div>
        {!visible.length && !showHolidays && (
          <p className="plan-grid-empty">Nothing on the calendar for these dates.</p>
        )}
      </div>
      <div className="plan-grid-mobile">
        <div className="plan-grid-head">{days.map(dayHeading)}</div>
        <div className="plan-mobile-list">
          {holidayLabels(day)}
          {columns(day, (item) => !item.time).map((item) => (
            <PlanActivityLink
              item={item}
              key={item.key}
              time={isDeadline(item) ? 'Due' : item.kind === 'event' ? 'All day' : 'Any time'}
            />
          ))}
          {timedBlocks(visible, day, preferences.timezone).map(({ item, label }) => (
            <PlanActivityLink item={item} key={item.key} time={label} />
          ))}
          {!columns(day, () => true).length &&
            !(showHolidays && holidays.some((holiday) => holiday.date === day)) && (
              <p>No activities planned for this day.</p>
            )}
        </div>
      </div>
    </>
  )
}
