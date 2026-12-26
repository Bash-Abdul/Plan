import { Activity, CalendarDays, Droplet, Dumbbell, ListChecks, Plus, Ruler } from 'lucide-react'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { Link, useOutletContext } from 'react-router'
import { ErrorNotice, Loading } from '../../app/feedback'
import stones from '../../assets/auth-leaves.webp'
import { usePlannerQuery } from '../../shared/api/planner-queries'
import { fmt, shift } from '../../shared/planner/model'
import { datesInWeek, usePlannerDate } from '../../shared/planner/planner-date'
import { Bar, Card, Empty, Segment } from '../../shared/ui/planner-ui'
import type { TrainingPeriod } from '../fitness/fitness-api'
import { RuleEditor } from '../rules/rule-editor'
import type { RuleDraft } from '../rules/rule-editor'
import type { RulePage } from '../rules/rule-api'
import { RuleOccurrenceContent } from '../rules/rule-occurrence'
import { RoutineCreation } from '../rules/routine-creation'
import { CheckInTrackers } from '../self-care/check-ins'
import type { CheckIn } from '../self-care/check-ins'
import type { ModuleSetting } from '../workspace/workspace-api'
import { SpaceSetup, WeekControls } from './my-life'
import { lifeHref } from './life-spaces'

export function WellbeingPage(): ReactElement {
  const modules = useOutletContext<ModuleSetting[]>()
  const enabled = new Set(
    modules.filter((module) => module.enabled).map((module) => module.moduleId),
  )
  const care = enabled.has('self-care')
  const rules = enabled.has('rules')
  const fitness = enabled.has('fitness')
  const date = usePlannerDate()
  const days = datesInWeek(date.day, date.firstDay)
  const range = new URLSearchParams({ from: days[0], to: shift(days[6], 1) })
  const training = usePlannerQuery<TrainingPeriod>('fitness', '/fitness?' + range, fitness)
  const checks = usePlannerQuery<CheckIn[]>('self-care', '/self-care/check-ins?' + range, care)
  const carePlan = usePlannerQuery<RulePage>('routines', '/rules?section=self-care&' + range, care)
  const habits = usePlannerQuery<RulePage>('routines', '/rules?section=rules&' + range, rules)
  const [view, setView] = useState<'Day' | 'Week'>('Day')
  const [create, setCreate] = useState(false)
  const [editor, edit] = useState<RuleDraft>()
  const occurrences = [...(carePlan.data?.occurrences ?? []), ...(habits.data?.occurrences ?? [])]
    .filter((item) => item.category?.trim().toLowerCase() !== 'home')
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        (a.time ?? '').localeCompare(b.time ?? '') ||
        a.title.localeCompare(b.title),
    )
  const selected =
    view === 'Day' ? occurrences.filter((item) => item.date === date.day) : occurrences
  const check = checks.data?.find((entry) => entry.date === date.day) ?? null
  const done = occurrences.filter((item) => item.state === 'completed').length
  const active = occurrences.filter((item) => item.state !== 'skipped').length
  const waterDays = checks.data?.filter((entry) => (entry.water ?? 0) > 0).length
  const latest = training.data?.measurements.at(-1)

  return (
    <div className="life-area-dashboard wellbeing-dashboard">
      <div className="life-area-hero">
        <div className="life-heading">
          <span className="life-area-icon">
            <Activity size={24} aria-hidden="true" />
          </span>
          <div>
            <h1>Wellbeing</h1>
            <p>Workouts, routines and check-ins for the week ahead.</p>
          </div>
        </div>
        <img src={stones} alt="" />
        <WeekControls date={date} />
      </div>
      {!(care || rules || fitness) && <SpaceSetup />}
      {(care || rules || fitness) && (
        <div className="life-date-rail" aria-label="Select a day" role="group">
          {days.map((day) => (
            <button
              key={day}
              type="button"
              aria-pressed={day === date.day}
              onClick={() => date.setDay(day)}
            >
              <span>{fmt(day, { weekday: 'short' })}</span>
              <strong>{Number(day.slice(-2))}</strong>
            </button>
          ))}
        </div>
      )}
      <div className="wellbeing-grid">
        <div className="life-area-stack">
          {(care || rules) && (
            <Card
              title={
                <>
                  <ListChecks size={18} aria-hidden="true" /> Routines &amp; habits
                </>
              }
              className="life-area-panel"
              action={<Segment values={['Day', 'Week']} value={view} onChange={setView} />}
            >
              {((care && carePlan.isPending) || (rules && habits.isPending)) && (
                <Loading label="Loading routines…" />
              )}
              {(carePlan.error || habits.error) && (
                <ErrorNotice error={carePlan.error ?? habits.error} />
              )}
              {(!care || carePlan.data) && (!rules || habits.data) && !selected.length && (
                <Empty>
                  No routines or habits scheduled {view === 'Day' ? 'for this day' : 'this week'}.
                </Empty>
              )}
              <div className="wellbeing-routines">
                {selected.map((item) => (
                  <div
                    key={item.id + item.date}
                    className="wellbeing-routine"
                    data-complete={item.state === 'completed'}
                  >
                    {view === 'Week' && (
                      <small>
                        {fmt(item.date, { weekday: 'short', day: 'numeric', month: 'short' })}
                      </small>
                    )}
                    <RuleOccurrenceContent
                      compact
                      occurrence={item}
                      onEdit={() =>
                        edit({ kind: item.kind, id: item.id, occurrenceDate: item.date })
                      }
                    />
                  </div>
                ))}
              </div>
              {(carePlan.data?.truncated || habits.data?.truncated) && (
                <p className="meta">Some occurrences fall outside the display limit.</p>
              )}
              <button
                className="pill primary life-wide-action"
                type="button"
                onClick={() => setCreate(true)}
              >
                <Plus size={16} aria-hidden="true" />{' '}
                {care && rules ? 'Add a routine or habit' : care ? 'Add a routine' : 'Add a habit'}
              </button>
            </Card>
          )}
          {care && (
            <Card
              title={
                <>
                  <Droplet size={18} aria-hidden="true" /> Daily check-in
                </>
              }
              className="life-area-panel wellbeing-checks"
            >
              {checks.isPending && <Loading label="Loading check-in…" />}
              {checks.error && <ErrorNotice error={checks.error} />}
              {checks.data && <CheckInTrackers key={date.day} day={date.day} checkIn={check} />}
            </Card>
          )}
        </div>
        <div className="life-area-stack">
          {fitness && (
            <Card
              title={
                <>
                  <Dumbbell size={18} aria-hidden="true" /> Movement
                </>
              }
              className="life-area-panel life-area-highlight"
              action={<small>This week</small>}
            >
              {training.isPending && <Loading label="Loading movement…" />}
              {training.error && <ErrorNotice error={training.error} />}
              {training.data && (
                <div className="life-area-metric">
                  <strong>
                    {training.data.stats.logged}
                    <small> / {training.data.goal} workouts</small>
                  </strong>
                  <Bar
                    value={Math.min(
                      100,
                      Math.round((training.data.stats.logged * 100) / training.data.goal),
                    )}
                  />
                </div>
              )}
              <div className="life-area-actions">
                <Link className="pill primary" to={lifeHref('/fitness', date.day, { add: 'plan' })}>
                  <CalendarDays size={15} aria-hidden="true" /> Plan workout
                </Link>
                <Link className="pill" to={lifeHref('/fitness', date.day, { add: 'log' })}>
                  <Plus size={15} aria-hidden="true" /> Log workout
                </Link>
              </div>
            </Card>
          )}
          {(waterDays !== undefined || active > 0) && (
            <Card title="This week at a glance" className="life-area-panel">
              <div className="life-area-summary">
                {waterDays !== undefined && (
                  <div>
                    <span>Days with water logged</span>
                    <strong>{waterDays}/7</strong>
                  </div>
                )}
                {active > 0 && (
                  <div>
                    <span>Routines &amp; habits done</span>
                    <strong>
                      {done}/{active}
                    </strong>
                  </div>
                )}
              </div>
            </Card>
          )}
          {fitness && (
            <Card
              title={
                <>
                  <Ruler size={18} aria-hidden="true" /> Measurements
                </>
              }
              className="life-area-panel"
            >
              {latest ? (
                <div className="life-area-summary">
                  <div>
                    <span>{latest.name}</span>
                    <strong>
                      {latest.amount} {latest.unit}
                    </strong>
                  </div>
                </div>
              ) : (
                <p className="meta">No measurements recorded this week.</p>
              )}
              <Link
                className="pill life-wide-action"
                to={lifeHref('/my-life/wellbeing/records', date.day, { add: 'measurement' })}
              >
                <Plus size={15} aria-hidden="true" /> Add a measurement
              </Link>
            </Card>
          )}
        </div>
      </div>
      {create && (
        <RoutineCreation
          simple={rules}
          checklist={care}
          day={date.day}
          close={() => setCreate(false)}
        />
      )}
      {editor && (
        <RuleEditor
          draft={editor}
          day={editor.occurrenceDate ?? date.day}
          close={() => edit(undefined)}
        />
      )}
    </div>
  )
}
