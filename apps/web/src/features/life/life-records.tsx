import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery } from '../../shared/api/planner-queries'
import { fmt, shift } from '../../shared/planner/model'
import { datesInWeek, PlannerWeek, usePlannerDate } from '../../shared/planner/planner-date'
import { Card, Empty } from '../../shared/ui/planner-ui'
import type { TrainingPeriod, Measurement } from '../fitness/fitness-api'
import { FitnessEditor } from '../fitness/fitness-editor'
import { CheckInTrackers } from '../self-care/check-ins'
import type { CheckIn } from '../self-care/check-ins'
import type { ModuleSetting } from '../workspace/workspace-api'
import { LifeHeading, SpaceSetup } from './my-life'
import { lifeHref } from './life-spaces'

const moodLabels = ['Low', 'Meh', 'Okay', 'Good', 'Bright']

export function LifeRecords(): ReactElement {
  const modules = useOutletContext<ModuleSetting[]>()
  const care = modules.some(({ moduleId, enabled }) => enabled && moduleId === 'self-care')
  const fitness = modules.some(({ moduleId, enabled }) => enabled && moduleId === 'fitness')
  const date = usePlannerDate()
  const [params, setParams] = useSearchParams()
  const [draft, edit] = useState<Measurement | 'new'>()
  const days = datesInWeek(date.day, date.firstDay)
  const range = new URLSearchParams({ from: days[0], to: shift(days[6], 1) })
  const checks = usePlannerQuery<CheckIn[]>('self-care', '/self-care/check-ins?' + range, care)
  const records = usePlannerQuery<TrainingPeriod>('fitness', '/fitness?' + range, fitness)
  const open = draft ?? (params.get('add') === 'measurement' ? 'new' : undefined)
  const dayLabel = fmt(date.day, { weekday: 'long', day: 'numeric', month: 'short' })

  function close(): void {
    edit(undefined)
    if (!params.has('add')) return
    const next = new URLSearchParams(params)
    next.delete('add')
    setParams(next, { replace: true })
  }

  return (
    <>
      <LifeHeading
        title="Personal records"
        caption="Check in for the day or look back at a week of measurements."
        action={
          fitness && (
            <button className="pill primary" type="button" onClick={() => edit('new')}>
              <Plus size={16} /> Add entry
            </button>
          )
        }
      />
      {!(fitness || care) && <SpaceSetup />}
      {(fitness || care) && <PlannerWeek {...date} />}
      <div className="life-deep-panels">
        {care && (
          <Card title={'Check-in · ' + dayLabel} className="life-work-panel life-check-panel">
            {checks.isPending && <Loading label="Loading check-ins…" />}
            {checks.error && (
              <RequestFailure error={checks.error} retry={() => void checks.refetch()} />
            )}
            {checks.data && (
              <CheckInTrackers
                key={date.day}
                day={date.day}
                checkIn={checks.data.find(({ date: day }) => day === date.day) ?? null}
              />
            )}
            {Boolean(checks.data?.length) && (
              <div className="life-record-history">
                <h3>Check-ins this week</h3>
                {checks.data?.map((entry) => (
                  <button
                    key={entry.date}
                    type="button"
                    className="life-row"
                    aria-pressed={entry.date === date.day}
                    onClick={() => date.setDay(entry.date)}
                  >
                    <span>
                      {fmt(entry.date, { weekday: 'short', day: 'numeric', month: 'short' })}
                    </span>
                    <small>
                      {[
                        entry.water === null ? '' : entry.water + ' glasses',
                        entry.mood === null ? '' : moodLabels[entry.mood - 1],
                        entry.energy === null ? '' : entry.energy + '/5 energy',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </button>
                ))}
              </div>
            )}
          </Card>
        )}
        {fitness && (
          <Card title="Measurements" className="life-work-panel">
            {records.isPending && <Loading label="Loading measurements…" />}
            {records.error && <ErrorNotice error={records.error} />}
            {records.data && !records.data.measurements.length && (
              <Empty>No measurements recorded this week.</Empty>
            )}
            {records.data?.measurements.map((entry) => (
              <div className="life-row" key={entry.id}>
                <span>
                  {entry.name}
                  <small>{fmt(entry.date, { day: 'numeric', month: 'short' })}</small>
                </span>
                <strong>
                  {entry.amount} {entry.unit}
                </strong>
                <button
                  className="round"
                  type="button"
                  aria-label={'Edit ' + entry.name}
                  onClick={() => edit(entry)}
                >
                  <Pencil size={15} />
                </button>
              </div>
            ))}
            {records.data?.truncated && (
              <p className="meta">This week contains more records than can be displayed.</p>
            )}
          </Card>
        )}
      </div>
      <Link className="life-text-link" to={lifeHref('/today', date.day)}>
        See the day on Today
      </Link>
      {fitness && open && (
        <FitnessEditor
          draft={{
            kind: 'measurement',
            day: open === 'new' ? date.day : open.date,
            measurement: open === 'new' ? undefined : open,
          }}
          close={close}
        />
      )}
    </>
  )
}
