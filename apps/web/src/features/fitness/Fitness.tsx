import { Check, Pencil } from 'lucide-react'
import { useState } from 'react'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { asDate, dateKey, fmt, short, shift } from '../../shared/planner/model'
import {
  datesInWeek,
  PlannerWeek,
  usePlannerDate,
  usePlannerRecordLink,
} from '../../shared/planner/planner-date'
import { Add, Bar, Card, Empty, Segment } from '../../shared/ui/planner-ui'
import type { TrainingPeriod, WorkoutPlan } from './fitness-api'
import { FitnessEditor } from './fitness-editor'
import type { FitnessDraft } from './fitness-editor'

export function Fitness() {
  const date = usePlannerDate()
  const link = usePlannerRecordLink()
  const [tab, setTab] = useState<'Training' | 'Health log'>('Training')
  const [editor, edit] = useState<FitnessDraft>()
  const [confirmLog, setConfirmLog] = useState<string>()
  const [goal, setGoal] = useState<{ week: string; count: string }>()
  const days = datesInWeek(date.day, date.firstDay)
  const from = days[0]
  const data = usePlannerQuery<TrainingPeriod>(
    'fitness',
    '/fitness?' + new URLSearchParams({ from, to: shift(days[6], 1) }),
  )
  const linked = usePlannerQuery<WorkoutPlan>(
    'fitness',
    '/fitness/plans/' + link.recordId,
    Boolean(link.recordId),
  )
  const save = usePlannerWrite('fitness')
  const selected = asDate(date.day)
  const year = selected.getFullYear()
  const month = selected.getMonth()
  const monthStart = dateKey(new Date(year, month, 1))
  const monthEnd = dateKey(new Date(year, month + 1, 1))
  const monthly = usePlannerQuery<TrainingPeriod>(
    'fitness',
    '/fitness?' + new URLSearchParams({ from: monthStart, to: monthEnd }),
    tab === 'Training',
  )
  const activeEditor =
    editor ??
    (linked.data && link.recordId
      ? { kind: 'plan' as const, day: date.day, plan: linked.data }
      : undefined)

  return (
    <>
      <div className="pagehead">
        <h1>Fitness</h1>
        <Segment values={['Training', 'Health log']} value={tab} onChange={setTab} />
        <button
          type="button"
          className="pill primary"
          onClick={() => edit({ kind: tab === 'Training' ? 'plan' : 'measurement', day: date.day })}
        >
          {tab === 'Training' ? '+ Plan workout' : '+ Add entry'}
        </button>
      </div>
      <PlannerWeek {...date} />
      {save.error && <ErrorNotice error={save.error} />}
      {link.recordId && linked.error && <ErrorNotice error={linked.error} />}
      {data.isPending ? (
        <Loading label="Loading fitness…" />
      ) : !data.data ? (
        <RequestFailure error={data.error} retry={() => void data.refetch()} />
      ) : tab === 'Health log' ? (
        <Card title="Health log" className="planner-surface">
          {!data.data.measurements.length && <Empty>No health entries this week.</Empty>}
          {data.data.measurements.map((entry) => (
            <div key={entry.id} className="row">
              <span className="row-title">
                {entry.name}
                <small>
                  {short(entry.date)} · {entry.amount} {entry.unit}
                </small>
              </span>
              <button
                type="button"
                className="edit"
                aria-label={'Edit ' + entry.name}
                onClick={() => edit({ kind: 'measurement', day: entry.date, measurement: entry })}
              >
                <Pencil size={15} aria-hidden="true" />
              </button>
            </div>
          ))}
        </Card>
      ) : (
        <>
          <Card className="fitness-hero planner-surface">
            <div>
              <small>Workouts this week</small>
              <div className="hero-score">
                {data.data.stats.logged}
                <span>/{data.data.goal}</span>
              </div>
              <form
                className="select-row"
                onSubmit={(event) => {
                  event.preventDefault()
                  if (save.isPending || goal?.week !== from) return
                  save.mutate(
                    {
                      path: '/fitness/goal/' + from,
                      method: 'PUT',
                      body: { count: Number(goal.count) },
                    },
                    { onSuccess: () => setGoal(undefined) },
                  )
                }}
              >
                <label>
                  Weekly goal{' '}
                  <input
                    className="number-small"
                    type="number"
                    min={1}
                    max={30}
                    required
                    value={goal?.week === from ? goal.count : data.data.goal}
                    onChange={(event) => setGoal({ week: from, count: event.target.value })}
                  />
                </label>
                {goal?.week === from && (
                  <button className="pill" disabled={save.isPending}>
                    Save goal
                  </button>
                )}
              </form>
            </div>
            <div>
              <div className="fitness-stats">
                <div>
                  <small>Total time</small>
                  <b>{data.data.stats.minutes} min</b>
                </div>
                <div>
                  <small>Active days</small>
                  <b>{data.data.stats.activeDays}/7</b>
                </div>
                <div>
                  <small>Scheduled</small>
                  <b>{data.data.stats.planned}</b>
                </div>
              </div>
              <Bar
                value={Math.min(100, Math.round((data.data.stats.logged / data.data.goal) * 100))}
              />
            </div>
          </Card>
          <div className="split section-gap planner-wide-left">
            <div className="stack">
              <Card title="Workout log" className="planner-surface">
                {days.map((day) => {
                  const plans = data.data?.plans.filter((plan) => plan.date === day) ?? []
                  return (
                    <section className="training-day" key={day}>
                      <h3>
                        {fmt(day, { weekday: 'short' })}
                        <small>{short(day)}</small>
                      </h3>
                      <div className="training-day-entries">
                        {!plans.length && <p className="meta">Rest day</p>}
                        {plans.map((plan) => (
                          <div key={plan.id} className="row planner-list-row">
                            {plan.logged ? (
                              <span className="training-logged" title="Logged">
                                <Check size={13} aria-hidden="true" />
                                <span className="sr-only">Logged</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="check training-complete"
                                disabled={save.isPending}
                                aria-label={'Complete ' + plan.title}
                                onClick={() =>
                                  save.mutate({
                                    path: '/fitness/plans/' + plan.id + '/complete',
                                    method: 'POST',
                                    body: { date: day },
                                  })
                                }
                              />
                            )}
                            <span className="row-title">{plan.title}</span>
                            <span className="meta training-plan-meta">
                              {[plan.time, plan.duration + ' min'].filter(Boolean).join(' · ')}
                            </span>
                            <button
                              type="button"
                              className="edit"
                              aria-label={'Edit ' + plan.title}
                              onClick={() => edit({ kind: 'plan', day, plan })}
                            >
                              <Pencil size={15} aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <Add
                        label={'Plan workout on ' + short(day)}
                        onClick={() => edit({ kind: 'plan', day })}
                      />
                    </section>
                  )
                })}
              </Card>
              <Card
                title="Workout history"
                className="planner-surface"
                action={
                  <button
                    type="button"
                    className="pill"
                    onClick={() => edit({ kind: 'log', day: date.day })}
                  >
                    Log workout
                  </button>
                }
              >
                {!data.data.logs.length && <Empty>No completed workouts this week.</Empty>}
                {data.data.logs.map((entry) => (
                  <div key={entry.id} className="row">
                    <span className="row-title">
                      {entry.title}
                      <small>
                        {short(entry.date)} · {entry.duration} min
                      </small>
                    </span>
                    <button
                      type="button"
                      className="pill danger"
                      disabled={save.isPending}
                      onClick={() => {
                        if (confirmLog === entry.id)
                          save.mutate(
                            { path: '/fitness/logs/' + entry.id, method: 'DELETE' },
                            { onSuccess: () => setConfirmLog(undefined) },
                          )
                        else setConfirmLog(entry.id)
                      }}
                    >
                      {confirmLog === entry.id ? 'Confirm removal' : 'Remove log'}
                    </button>
                  </div>
                ))}
              </Card>
            </div>
            <Card
              title="Training calendar"
              className="planner-surface"
              action={<small>{fmt(date.day, { month: 'long' })}</small>}
            >
              <div className="mini-calendar">
                {datesInWeek(monthStart, date.firstDay).map((day) => (
                  <small key={'label-' + day}>{fmt(day, { weekday: 'short' })}</small>
                ))}
                {Array.from(
                  { length: (asDate(monthStart).getDay() - date.firstDay + 7) % 7 },
                  (_, index) => (
                    <span key={'space-' + index} />
                  ),
                )}
                {Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, index) => {
                  const day = shift(monthStart, index)
                  const planned = monthly.data?.plans.some((plan) => plan.date === day)
                  return (
                    <button
                      type="button"
                      className={day === date.day ? 'active' : planned ? 'trained' : ''}
                      key={day}
                      onClick={() => date.setDay(day)}
                      aria-label={'Select ' + short(day)}
                    >
                      {index + 1}
                    </button>
                  )
                })}
              </div>
            </Card>
          </div>
        </>
      )}
      {data.data?.truncated && (
        <p className="muted">
          Some records are outside the display limit. Weekly totals include all saved workouts.
        </p>
      )}
      {activeEditor && (
        <FitnessEditor
          draft={activeEditor}
          close={() => {
            edit(undefined)
            link.clear()
          }}
        />
      )}
    </>
  )
}
