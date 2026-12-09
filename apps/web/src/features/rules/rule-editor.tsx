import { useState } from 'react'
import type { FormEvent } from 'react'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { readRepeat, RecurrenceFields } from '../../shared/planner/recurrence-fields'
import { Modal } from '../../shared/ui/planner-ui'
import type { Rule, RuleKind } from './rule-api'

export interface RuleDraft {
  kind: RuleKind
  id?: string
}

export function RuleEditor({
  draft,
  day,
  close,
}: {
  draft: RuleDraft
  day: string
  close: () => void
}) {
  const query = usePlannerQuery<Rule>('routines', '/rules/' + draft.id, Boolean(draft.id))
  return (
    <Modal title={(draft.id ? 'Edit ' : 'Add ') + draft.kind} onClose={close}>
      {draft.id && query.isPending ? (
        <Loading label="Loading details…" />
      ) : draft.id && !query.data ? (
        <RequestFailure error={query.error} retry={() => void query.refetch()} />
      ) : (
        <RuleForm
          kind={draft.kind}
          rule={draft.id ? query.data : undefined}
          day={day}
          close={close}
        />
      )}
    </Modal>
  )
}

function RuleForm({
  kind,
  rule,
  day,
  close,
}: {
  kind: RuleKind
  rule?: Rule
  day: string
  close: () => void
}) {
  const save = usePlannerWrite('routines')
  const [confirm, setConfirm] = useState(false)
  const [steps, setSteps] = useState<{ key: string; id?: string; label: string }[]>(
    () =>
      rule?.steps.map((step) => ({ ...step, key: step.id })) ??
      (kind === 'routine' ? [{ key: crypto.randomUUID(), label: '' }] : []),
  )

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (save.isPending) return
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? '').trim()
    const scheduling =
      kind === 'commitment'
        ? {}
        : {
            startDate: value('startDate'),
            time: value('time') || null,
            repeat: readRepeat(form),
            steps: steps.map(({ id, label }) => ({ id, label })),
          }
    save.mutate(
      {
        path: rule ? '/rules/' + rule.id : '/rules',
        method: rule ? 'PUT' : 'POST',
        body: {
          kind,
          title: value('title'),
          description: value('description') || null,
          category: value('category') || null,
          ...scheduling,
        },
      },
      { onSuccess: close },
    )
  }

  function move(index: number, direction: number): void {
    const items = [...steps]
    const [step] = items.splice(index, 1)
    items.splice(index + direction, 0, step)
    setSteps(items)
  }

  return (
    <form className="form" onSubmit={submit}>
      <fieldset className="form" disabled={save.isPending || rule?.retired}>
        <label>
          Name
          <input autoFocus name="title" required maxLength={120} defaultValue={rule?.title} />
        </label>
        <label>
          Notes
          <textarea name="description" maxLength={4000} defaultValue={rule?.description ?? ''} />
        </label>
        <label>
          Category
          <input name="category" maxLength={60} defaultValue={rule?.category ?? ''} />
        </label>
        {kind !== 'commitment' && (
          <>
            <div className="fields">
              <label>
                Start date
                <input
                  name="startDate"
                  type="date"
                  required
                  defaultValue={rule?.startDate ?? day}
                />
              </label>
              <label>
                Time
                <input name="time" type="time" defaultValue={rule?.time ?? ''} />
              </label>
            </div>
            <RecurrenceFields
              initial={rule?.repeat ?? { frequency: 'daily' }}
              existingSeries={Boolean(rule?.seriesId)}
            />
          </>
        )}
        {kind === 'routine' && (
          <fieldset className="form">
            <legend>Steps</legend>
            {steps.map((step, index) => (
              <div className="routine-step-input" key={step.key}>
                <input
                  aria-label={'Step ' + (index + 1)}
                  required
                  maxLength={120}
                  value={step.label}
                  onChange={(event) =>
                    setSteps(
                      steps.map((item) =>
                        item.key === step.key ? { ...item, label: event.target.value } : item,
                      ),
                    )
                  }
                />
                <button
                  type="button"
                  className="pill"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  aria-label={'Move step ' + (index + 1) + ' up'}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="pill"
                  disabled={index === steps.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={'Move step ' + (index + 1) + ' down'}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="pill"
                  disabled={steps.length === 1}
                  onClick={() => setSteps(steps.filter((item) => item.key !== step.key))}
                  aria-label={'Remove step ' + (index + 1)}
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              className="pill"
              disabled={steps.length >= 30}
              onClick={() => setSteps([...steps, { key: crypto.randomUUID(), label: '' }])}
            >
              Add step
            </button>
          </fieldset>
        )}
        <div className="form-actions">
          {rule && (
            <button
              className="pill danger"
              type="button"
              onClick={() => {
                if (!confirm) return setConfirm(true)
                save.mutate({ path: '/rules/' + rule.id, method: 'DELETE' }, { onSuccess: close })
              }}
            >
              {confirm ? 'Confirm deletion' : 'Delete ' + kind}
            </button>
          )}
          <button className="pill primary">
            {save.isPending ? 'Saving…' : (rule ? 'Save ' : 'Add ') + kind}
          </button>
        </div>
      </fieldset>
      {save.error && <ErrorNotice error={save.error} />}
    </form>
  )
}
