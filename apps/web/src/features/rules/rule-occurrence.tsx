import { ErrorNotice } from '../../app/feedback'
import { usePlannerWrite } from '../../shared/api/planner-queries'
import { Toggle } from '../../shared/ui/planner-ui'
import type { RuleOccurrence } from './rule-api'

export function RuleOccurrenceContent({
  occurrence,
  onEdit,
}: {
  occurrence: RuleOccurrence
  onEdit?: () => void
}) {
  const save = usePlannerWrite('routines')
  const { id, date, title, time, steps, state, kind } = occurrence
  const path = '/rules/' + id + '/occurrences/' + date
  const skipped = state === 'skipped'
  return (
    <fieldset disabled={save.isPending}>
      <div className="row">
        {kind === 'habit' && !skipped && (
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
        <span className="row-title">
          {time && <small>{time} · </small>}
          {title}
        </span>
        {kind === 'routine' && (
          <small>
            {steps.filter((step) => step.completed).length}/{steps.length} steps
          </small>
        )}
        {skipped && <small>Skipped</small>}
        {onEdit && !occurrence.retired && (
          <button className="pill" type="button" aria-label={'Edit ' + title} onClick={onEdit}>
            Edit
          </button>
        )}
        <button
          className="pill"
          type="button"
          aria-label={(skipped ? 'Reopen ' : 'Skip ') + title}
          onClick={() =>
            save.mutate({ path, method: 'PUT', body: { state: skipped ? 'open' : 'skipped' } })
          }
        >
          {skipped ? 'Reopen' : 'Skip'}
        </button>
      </div>
      {!skipped &&
        steps.map((step) => (
          <div className="row" key={step.id}>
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
            <span className="row-title">{step.label}</span>
          </div>
        ))}
      {save.error && <ErrorNotice error={save.error} />}
    </fieldset>
  )
}
