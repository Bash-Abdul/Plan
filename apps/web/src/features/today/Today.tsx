import { usePlanner } from '../../shared/planner/context'
import { useState } from 'react'
import { Droplet, CalendarDays, Sun } from 'lucide-react'
import { fmt, occurs, percent, shift, short, tally } from '../../shared/planner/model'
import dayfoldMascot from '../../assets/dayfold-mascot.png'
import { Add, Bar, Card, Empty, Row, Segment, WeekStrip } from '../../shared/ui/planner-ui'
import { schedule, colors, ScheduledRow } from '../calendar/schedule'
import './today.css'
export function Today({ enabledModules }: { enabledModules: readonly string[] }) {
  const { data, day, go, edit, setData } = usePlanner()
  const [view, setView] = useState<'Schedule' | 'Tasks'>('Schedule')
  const active = data.entries.filter((e) => occurs(e, day))
  const groups = [
    { title: 'Tasks', moduleId: 'tasks', kind: 'task', color: 'amber' },
    { title: 'Fitness', moduleId: 'fitness', kind: 'workout', color: 'sage' },
    { title: 'Self-care', moduleId: 'self-care', kind: 'routine', color: 'blush' },
  ] as const
  const logs = data.logs[day] ?? {}
  const setLog = (key: string, value: string | number) =>
    setData((prev) => ({
      ...prev,
      logs: { ...prev.logs, [day]: { ...prev.logs[day], [key]: value } },
    }))
  const water = Number(logs.water ?? 0)
  const tasks = active.filter((e) => e.kind === 'task')
  const habits = active.filter((e) => e.kind === 'habit')
  const trackers = active.filter((e) => e.kind === 'tracker')
  const reminders = active.filter((e) => e.kind === 'reminder')
  const stats = groups
    .filter((group) => enabledModules.includes(group.moduleId))
    .map((group) => {
      const entries = active.filter((entry) => entry.kind === group.kind)
      return { ...group, entries, count: tally(entries, day) }
    })
  const [wellDone, wellTotal] = tally([...habits, ...trackers], day)
  const total = stats.reduce(
    ([a, b], s) => [a + s.count[0], b + s.count[1]],
    [
      wellDone + Number(water >= 8) + Number(!!logs.mood) + Number(!!logs.energy),
      wellTotal + (Object.keys(logs).length ? 3 : 0),
    ],
  )
  const progress = percent(total)
  const agenda = schedule(data.entries, day)
  const upcoming = Array.from({ length: 7 }, (_, i) => shift(day, i + 1))
    .flatMap((d) =>
      schedule(data.entries, d)
        .filter((e) => ['event', 'workout', 'bill'].includes(e.kind))
        .map((e) => ({ e, d })),
    )
    .slice(0, 4)
  return (
    <div className="today-page">
      <section className="today-hero">
        <div className="today-date">
          <span className="today-label">
            <Sun size={17} aria-hidden="true" /> Today
          </span>
          <h1>{fmt(day, { weekday: 'long' })}</h1>
          <time dateTime={day}>{fmt(day, { day: 'numeric', month: 'long', year: 'numeric' })}</time>
          <button className="pill primary add-to-day" onClick={() => edit({ kind: 'task' })}>
            + Add task
          </button>
        </div>
        <img className="today-mascot" src={dayfoldMascot} width={184} height={184} alt="" />
        <div className="today-progress">
          <h2>Daily progress</h2>
          {total[1] > 0 ? (
            <>
              <p className="today-score">{progress}%</p>
              <p>
                {total[0]} of {total[1]} activities complete
              </p>
              <Bar value={progress} color="amber" />
            </>
          ) : (
            <p>No progress to show yet.</p>
          )}
          <ul className="today-legend">
            {stats.map(({ title, color, count }) => (
              <li key={title}>
                <span className="dot" style={{ background: 'var(--' + color + ')' }} />
                <span>{title}</span>
                <b>{count[1] ? count.join('/') : '—'}</b>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <WeekStrip />
      {stats.length > 0 && (
        <div className="today-summaries">
          {stats.map(({ title, color, count, entries }) => (
            <Card
              className={'today-summary today-summary-' + color}
              key={title}
              title={title}
              action={count[1] > 0 && <strong>{percent(count)}%</strong>}
            >
              <Bar value={percent(count)} color={color} />
              {entries.length > 0 ? (
                <>
                  <p className="count">
                    {count[0]} of {count[1]} done
                  </p>
                  {entries.slice(0, 3).map((entry) => (
                    <Row
                      key={entry.id}
                      entry={entry}
                      date={day}
                      check={entry.kind !== 'routine'}
                      meta={entry.kind === 'routine' ? tally([entry], day).join('/') : entry.time}
                    />
                  ))}
                </>
              ) : (
                <Empty>
                  {title === 'Tasks'
                    ? 'No tasks planned.'
                    : title === 'Fitness'
                      ? 'No workouts planned.'
                      : 'No routines planned.'}
                </Empty>
              )}
            </Card>
          ))}
        </div>
      )}
      <div className="today-columns">
        <Card
          className="agenda-card"
          title={fmt(day, { weekday: 'long' }) + ' schedule'}
          action={<Segment values={['Schedule', 'Tasks']} value={view} onChange={setView} />}
        >
          {view === 'Schedule' ? (
            <>
              <div className="agenda-key">
                <button className="pill" onClick={() => edit({ kind: 'event', date: day })}>
                  + Add event
                </button>
              </div>
              {agenda.length ? (
                agenda.map((e) => <ScheduledRow key={e.id} entry={e} date={day} />)
              ) : (
                <Empty>Your schedule is open.</Empty>
              )}
            </>
          ) : tasks.length ? (
            tasks.map((e) => <Row key={e.id} entry={e} date={day} meta={e.category} />)
          ) : (
            <Empty>Nothing on the task list today.</Empty>
          )}
        </Card>
        <Card
          title="Daily check-in"
          action={<Add label="Add custom tracker" onClick={() => edit({ kind: 'tracker' })} />}
        >
          {trackers.map((e) => (
            <Row key={e.id} entry={e} date={day} />
          ))}
          <div className="tracking">
            <div className="track-title">
              Water <span>{water} of 8 glasses</span>
            </div>
            <div className="water">
              {Array.from({ length: 8 }, (_, i) => (
                <button
                  key={i}
                  aria-pressed={i < water}
                  aria-label={'Log ' + (i + 1) + (i === 0 ? ' glass' : ' glasses') + ' of water'}
                  onClick={() => setLog('water', water === i + 1 ? i : i + 1)}
                >
                  <Droplet size={19} fill={i < water ? 'currentColor' : 'none'} />
                </button>
              ))}
            </div>
          </div>
          <div className="tracking">
            <div className="track-title">Mood</div>
            <div className="track-options">
              {['Low', 'Meh', 'Okay', 'Good', 'Bright'].map((m) => (
                <button
                  key={m}
                  className={logs.mood === m ? 'active' : ''}
                  aria-pressed={logs.mood === m}
                  onClick={() => setLog('mood', m)}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          <div className="tracking">
            <div className="track-title">
              Energy <span>{logs.energy ? logs.energy + ' of 5' : ''}</span>
            </div>
            <div className="track-options">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  className={logs.energy === n ? 'active' : ''}
                  aria-label={'Energy ' + n + ' of 5'}
                  aria-pressed={logs.energy === n}
                  onClick={() => setLog('energy', n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </Card>
        <div className="stack today-updates">
          <Card
            title="Coming up"
            action={
              <button className="pill" onClick={() => go('Calendar')}>
                <CalendarDays size={13} /> Calendar
              </button>
            }
          >
            {upcoming.length ? (
              upcoming.map(({ e, d }) => (
                <button
                  className="upcoming"
                  key={e.id + d}
                  onClick={() => {
                    edit({ kind: e.kind, entry: e })
                  }}
                >
                  <i className="dot" style={{ background: 'var(--' + colors[e.kind] + ')' }} />
                  <span>{e.title}</span>
                  <small>{short(d)}</small>
                </button>
              ))
            ) : (
              <Empty>Nothing in the next seven days.</Empty>
            )}
          </Card>
          <Card
            title="Reminders"
            action={<Add label="Add reminder" onClick={() => edit({ kind: 'reminder' })} />}
          >
            {reminders.length ? (
              reminders.map((e) => <Row key={e.id} entry={e} date={day} />)
            ) : (
              <Empty>No reminders today.</Empty>
            )}
          </Card>
          {enabledModules.includes('rules') && (
            <Card
              title="Habits"
              action={<Add label="Add habit" onClick={() => edit({ kind: 'habit' })} />}
            >
              {habits.length ? (
                habits.map((e) => <Row key={e.id} entry={e} date={day} />)
              ) : (
                <Empty>No habits today.</Empty>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
