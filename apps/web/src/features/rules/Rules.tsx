import { useState } from 'react'
import { CheckCircle2, Sparkles } from 'lucide-react'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery } from '../../shared/api/planner-queries'
import { shift } from '../../shared/planner/model'
import { PlannerWeek, usePlannerDate } from '../../shared/planner/planner-date'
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

export function RuleWorkspace({ section }: { section: RuleSection }) {
  const date = usePlannerDate()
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
  const scheduled = query.data?.occurrences ?? []
  const commitments = query.data?.rules.filter((rule) => rule.kind === 'commitment') ?? []
  const definitions = all
    ? (query.data?.rules.filter(
        (rule) => rule.kind === kind && !scheduled.some((occurrence) => occurrence.id === rule.id),
      ) ?? [])
    : []

  function edit(rule: Pick<RuleSummary, 'id' | 'kind'>): void {
    setEditor({ id: rule.id, kind: rule.kind })
  }

  return (
    <>
      <PlannerWeek {...date} />
      {query.isPending && <Loading label={routines ? 'Loading routines…' : 'Loading rules…'} />}
      {query.error &&
        (query.data ? (
          <ErrorNotice error={query.error} />
        ) : (
          <RequestFailure error={query.error} retry={() => void query.refetch()} />
        ))}
      {query.data && (
        <div aria-busy={query.isFetching} className={routines ? '' : 'two'}>
          {!routines && (
            <Card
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
                <div className="row" key={rule.id}>
                  <div className="row-title">
                    {rule.title}
                    {rule.description && <small className="row-sub">{rule.description}</small>}
                  </div>
                  <button
                    type="button"
                    className="pill"
                    aria-label={'Edit ' + rule.title}
                    onClick={() => edit(rule)}
                  >
                    Edit
                  </button>
                </div>
              ))}
            </Card>
          )}
          <Card
            title={
              <>
                <CheckCircle2 size={17} /> {routines ? 'Routines' : 'Habits'}
              </>
            }
            action={
              <div className="select-row">
                <button
                  type="button"
                  className="pill"
                  aria-pressed={all}
                  onClick={() => setAll(!all)}
                >
                  {all ? 'Scheduled only' : routines ? 'All routines' : 'All habits'}
                </button>
                <Add label={'Add ' + kind} onClick={() => setEditor({ kind })} />
              </div>
            }
          >
            {!scheduled.length && !definitions.length && (
              <Empty>{routines ? 'No routines' : 'No habits'} for this day.</Empty>
            )}
            {scheduled.map((occurrence) => (
              <RuleOccurrenceContent
                key={occurrence.id + occurrence.date}
                occurrence={occurrence}
                onEdit={() => edit(occurrence)}
              />
            ))}
            {definitions.map((rule) => (
              <div className="row" key={rule.id}>
                <span className="row-title">{rule.title}</span>
                <small>Not scheduled</small>
                <button
                  type="button"
                  className="pill"
                  aria-label={'Edit ' + rule.title}
                  onClick={() => edit(rule)}
                >
                  Edit
                </button>
              </div>
            ))}
          </Card>
        </div>
      )}
      {query.data?.truncated && (
        <p className="muted">Some records fall outside the display limit.</p>
      )}
      {editor && <RuleEditor draft={editor} day={date.day} close={() => setEditor(undefined)} />}
    </>
  )
}
