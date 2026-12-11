import { Pencil, RotateCcw, SkipForward } from 'lucide-react'
import { ErrorNotice } from '../../app/feedback'
import { usePlannerWrite } from '../../shared/api/planner-queries'
import { Toggle } from '../../shared/ui/planner-ui'
import type { RuleOccurrence } from './rule-api'

function careRoutineLabel(time: string | null): string {
  if (!time) return 'Wellbeing'
  if (time < '12:00') return 'Morning'
  if (time >= '17:00') return 'Evening'
  return 'Wellbeing'
}

export function RuleOccurrenceContent({
  occurrence,
  onEdit,
  compact = false,
  careCard = false,
}: {
  occurrence: RuleOccurrence
  onEdit?: () => void
  compact?: boolean
  careCard?: boolean
}) {
  const save = usePlannerWrite('routines')
  const { id, date, title, time, steps, state, kind } = occurrence
  const path = '/rules/' + id + '/occurrences/' + date
  const skipped = state === 'skipped'
  const progress = steps.filter((step) => step.completed).length + '/' + steps.length + ' steps'
  const skipAction = (
    <button
      className="edit"
      type="button"
      aria-label={(skipped ? 'Reopen ' : 'Skip ') + title}
      title={skipped ? 'Reopen' : 'Skip'}
      onClick={() =>
        save.mutate({ path, method: 'PUT', body: { state: skipped ? 'open' : 'skipped' } })
      }
    >
      {skipped ? (
        <RotateCcw size={14} aria-hidden="true" />
      ) : (
        <SkipForward size={14} aria-hidden="true" />
      )}
    </button>
  )

  if (careCard && kind === 'routine') {
    return (
      <fieldset className="care-routine" disabled={save.isPending}>
        <div className="care-routine-heading">
          <h3>{title}</h3>
          <div className="planner-heading-actions">
            {skipped && skipAction}
            {onEdit && !occurrence.retired && (
              <button className="pill" type="button" aria-label={'Edit ' + title} onClick={onEdit}>
                Edit
              </button>
            )}
          </div>
        </div>
        <div className="care-routine-meta">
          <span>{careRoutineLabel(time)}</span>
          <span>{skipped ? 'Skipped' : progress}</span>
        </div>
        {!skipped && <RuleOccurrenceSteps occurrence={occurrence} />}
        {save.error && <ErrorNotice error={save.error} />}
      </fieldset>
    )
  }

  return (
    <fieldset disabled={save.isPending}>
      <div className={compact ? 'row summary-entry' : 'row'} data-done={state === 'completed'}>
        {kind !== 'routine' && !skipped && (
          <Toggle
            value={state === 'completed'}
            label={'Complete ' + title}
            onClick={() =>
              save.mutate({
                path,
                method: 'PUT',
                body: { state: state === 'completed' ? 'open' : 'completed' },
              })
            }
          />
        )}
        <span className="row-title summary-entry-title">
          {time && <small>{time} · </small>}
          {title}
        </span>
        {kind === 'routine' && <small>{progress}</small>}
        {skipped && <small>Skipped</small>}
        {onEdit && !occurrence.retired && (
          <button
            className="edit"
            type="button"
            aria-label={'Edit ' + title}
            title={'Edit ' + title}
            onClick={onEdit}
          >
            <Pencil size={15} aria-hidden="true" />
          </button>
        )}
        {!compact && (!careCard || skipped) && skipAction}
      </div>
      {!skipped && <RuleOccurrenceSteps occurrence={occurrence} compact={compact} />}
      {save.error && <ErrorNotice error={save.error} />}
    </fieldset>
  )
}

export function RuleOccurrenceSteps({
  occurrence,
  compact = false,
}: {
  occurrence: RuleOccurrence
  compact?: boolean
}) {
  const save = usePlannerWrite('routines')
  const path = '/rules/' + occurrence.id + '/occurrences/' + occurrence.date
  if (!occurrence.steps.length) return null
  return (
    <fieldset disabled={save.isPending}>
      {occurrence.steps.map((step) => (
        <div
          className={
            compact ? 'row routine-step-row summary-entry summary-step' : 'row routine-step-row'
          }
          data-done={step.completed}
          key={step.id}
        >
          <Toggle
            value={step.completed}
            label={'Complete ' + step.label}
            onClick={() =>
              save.mutate({
                path: path + '/steps/' + step.id,
                method: 'PUT',
                body: { completed: !step.completed },
              })
            }
          />
          <span className="row-title">
            <span className="summary-entry-title">{step.label}</span>
            {step.note && <small className="step-note">{step.note}</small>}
          </span>
        </div>
      ))}
      {save.error && <ErrorNotice error={save.error} />}
    </fieldset>
  )
}
