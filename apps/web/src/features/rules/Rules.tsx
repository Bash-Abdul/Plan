import { useState } from 'react'
import type { ReactNode } from 'react'
import { CheckCircle2, Pencil, Sparkles } from 'lucide-react'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery } from '../../shared/api/planner-queries'
import { fmt, shift } from '../../shared/planner/model'
import {
  PlannerWeek,
  usePlannerDate,
  usePlannerRecordLink,
} from '../../shared/planner/planner-date'
import { Add, Card, Empty } from '../../shared/ui/planner-ui'
import type { RuleKind, RulePage, RuleSection, RuleSummary } from './rule-api'
import { RuleEditor } from './rule-editor'
import type { RuleDraft } from './rule-editor'
import { RuleOccurrenceContent } from './rule-occurrence'

export function Rules() {
  return (
    <>
      <div className="pagehead">
        <h1>Rules</h1>
      </div>
      <RuleWorkspace section="rules" />
    </>
  )
}

export function RuleWorkspace({
  section,
  heading,
}: {
  section: RuleSection
  heading?: (action: ReactNode) => ReactNode
}) {
  const date = usePlannerDate()
  const link = usePlannerRecordLink()
  const [editor, setEditor] = useState<RuleDraft>()
  const [all, setAll] = useState(false)
  const query = usePlannerQuery<RulePage>(
    'routines',
    '/rules?' +
      new URLSearchParams({
        section,
        from: date.day,
        to: shift(date.day, 1),
      }),
  )
  const routines = section === 'self-care'
  const kind: RuleKind = routines ? 'routine' : 'habit'
  const opened =
    editor ?? (link.recordId ? { kind, id: link.recordId, occurrenceDate: date.day } : undefined)
  const scheduled = query.data?.occurrences ?? []
  const commitments = query.data?.rules.filter((rule) => rule.kind === 'commitment') ?? []
  const definitions = all
    ? (query.data?.rules.filter(
        (rule) =>
          (rule.kind === kind || (routines && rule.kind === 'activity')) &&
          !scheduled.some((occurrence) => occurrence.id === rule.id),
      ) ?? [])
    : []

  function edit(rule: Pick<RuleSummary, 'id' | 'kind'>): void {
    setEditor({ id: rule.id, kind: rule.kind })
  }

  function occurrenceRows() {
    return scheduled.map((occurrence) => (
      <div
        key={occurrence.id + occurrence.date}
        className={routines ? 'card planner-surface routine-occurrence-card' : undefined}
      >
        <RuleOccurrenceContent
          occurrence={occurrence}
          careCard={routines}
          onEdit={() =>
            setEditor({
              id: occurrence.id,
              kind: occurrence.kind,
              occurrenceDate: occurrence.date,
            })
          }
        />
      </div>
    ))
  }

  function definitionRows() {
    return definitions.map((rule) => (
      <div
        className={routines ? 'card planner-surface routine-occurrence-card row' : 'row'}
        key={rule.id}
      >
        <span className="row-title">{rule.title}</span>
        <small>Not scheduled</small>
        <button
          type="button"
          className="edit"
          aria-label={'Edit ' + rule.title}
          onClick={() => edit(rule)}
        >
          <Pencil size={15} aria-hidden="true" />
        </button>
      </div>
    ))
  }

  const actions = (
    <div className="planner-heading-actions">
      <button type="button" className="pill" aria-pressed={all} onClick={() => setAll(!all)}>
        {all ? 'Scheduled only' : routines ? 'All routines' : 'All habits'}
      </button>
      {!routines && <Add label="Add habit" onClick={() => setEditor({ kind: 'habit' })} />}
    </div>
  )
  const empty = !scheduled.length && !definitions.length

  return (
    <>
      {heading?.(
        <button className="pill primary" type="button" onClick={() => setEditor({ kind })}>
          <span aria-hidden="true">+ </span>Add routine
        </button>,
      )}
      <PlannerWeek {...date} />
      {query.isPending && <Loading label={routines ? 'Loading routines…' : 'Loading rules…'} />}
      {query.error &&
        (query.data ? (
          <ErrorNotice error={query.error} />
        ) : (
          <RequestFailure error={query.error} retry={() => void query.refetch()} />
        ))}
      {query.data &&
        (routines ? (
          <section>
            <div className="planner-subhead">
              <h2>{fmt(date.day, { weekday: 'long', day: 'numeric', month: 'short' })}</h2>
              {actions}
            </div>
            {all && (
              <div className="care-activity-action">
                <button
                  type="button"
                  className="pill"
                  onClick={() => setEditor({ kind: 'activity' })}
                >
                  Add activity
                </button>
              </div>
            )}
            {empty && (
              <Card className="planner-surface">
                <Empty>No routines or activities for this day.</Empty>
              </Card>
            )}
            <div className="routine-grid" aria-busy={query.isFetching}>
              {occurrenceRows()}
              {definitionRows()}
            </div>
          </section>
        ) : (
          <div aria-busy={query.isFetching} className="two">
            <Card
              className="planner-surface"
              title={
                <>
                  <Sparkles size={17} /> Personal commitments
                </>
              }
              action={
                <Add label="Add commitment" onClick={() => setEditor({ kind: 'commitment' })} />
              }
            >
              {!commitments.length && <Empty>No personal commitments yet.</Empty>}
              {commitments.map((rule) => (
                <div className="row planner-list-row" key={rule.id}>
                  <div className="row-title">
                    {rule.title}
                    {rule.description && <small className="row-sub">{rule.description}</small>}
                  </div>
                  <button
                    type="button"
                    className="edit"
                    aria-label={'Edit ' + rule.title}
                    onClick={() => edit(rule)}
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </Card>
            <Card
              className="planner-surface"
              title={
                <>
                  <CheckCircle2 size={17} /> Habits
                </>
              }
              action={actions}
            >
              {empty && <Empty>No habits for this day.</Empty>}
              {occurrenceRows()}
              {definitionRows()}
            </Card>
          </div>
        ))}
      {query.data?.truncated && (
        <p className="muted">Some records fall outside the display limit.</p>
      )}
      {opened && (
        <RuleEditor
          draft={opened}
          day={date.day}
          close={() => {
            setEditor(undefined)
            link.clear()
          }}
        />
      )}
    </>
  )
}
