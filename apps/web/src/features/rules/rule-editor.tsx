import { Plus } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { readRepeat, RecurrenceFields } from '../../shared/planner/recurrence-fields'
import { Modal } from '../../shared/ui/planner-ui'
import { ReminderEditor } from '../reminders/reminder-editor'
import type { Rule, RuleKind } from './rule-api'

export interface RuleDraft {
  kind: RuleKind
  id?: string
  occurrenceDate?: string
  defaultCategory?: string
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
  const kind = query.data?.kind ?? draft.kind
  return (
    <Modal title={(draft.id ? 'Edit ' : 'Add ') + kind} onClose={close} className="quick-editor">
      {draft.id && query.isPending ? (
        <Loading label="Loading details…" />
      ) : draft.id && !query.data ? (
        <RequestFailure error={query.error} retry={() => void query.refetch()} />
      ) : (
        <RuleForm
          kind={kind}
          rule={draft.id ? query.data : undefined}
          day={day}
          close={close}
          defaultCategory={draft.defaultCategory}
        />
      )}
      {draft.id && kind !== 'commitment' && query.data && !query.data.retired && (
        <ReminderEditor
          source="rule"
          sourceId={draft.id}
          repeating
          occurrenceDate={draft.occurrenceDate}
        />
      )}
    </Modal>
  )
}

function RuleForm({
  kind,
  rule,
  defaultCategory,
  day,
  close,
}: {
  kind: RuleKind
  rule?: Rule
  defaultCategory?: string
  day: string
  close: () => void
}) {
  const save = usePlannerWrite('routines')
  const [confirm, setConfirm] = useState(false)
  const [steps, setSteps] = useState<
    { key: string; id?: string; label: string; note: string | null }[]
  >(
    () =>
      rule?.steps.map((step) => ({ ...step, key: step.id })) ??
      (kind === 'routine' ? [{ key: crypto.randomUUID(), label: '', note: null }] : []),
  )

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (save.isPending) return
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? '').trim()
    const repeat = readRepeat(form)
    const previousEnd = rule?.repeat?.until
    if (
      kind === 'routine' &&
      repeat.frequency !== 'once' &&
      previousEnd &&
      previousEnd >= value('startDate')
    )
      repeat.until = previousEnd
    const scheduling =
      kind === 'commitment' && !value('startDate')
        ? { startDate: null }
        : {
            startDate: value('startDate'),
            time: value('time') || null,
            repeat,
            steps: steps.map(({ id, label, note }) => ({ id, label, note: note?.trim() || null })),
          }
    save.mutate(
      {
        path: rule ? '/rules/' + rule.id : '/rules',
        method: rule ? 'PUT' : 'POST',
        body: {
          kind,
          title: value('title'),
          description:
            kind === 'routine' ? (rule?.description ?? null) : value('description') || null,
          category:
            kind === 'routine'
              ? (rule?.category ?? defaultCategory ?? null)
              : value('category') || null,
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
        {kind !== 'routine' && (
          <>
            <label>
              Notes
              <textarea
                name="description"
                maxLength={4000}
                defaultValue={rule?.description ?? ''}
              />
            </label>
            <label>
              Category
              <input
                name="category"
                maxLength={60}
                defaultValue={rule?.category ?? defaultCategory ?? ''}
              />
            </label>
          </>
        )}
        <>
          <div className="fields">
            <label>
              Start date
              <input
                name="startDate"
                type="date"
                required={kind !== 'commitment'}
                defaultValue={rule?.startDate ?? (kind === 'commitment' ? '' : day)}
              />
            </label>
            <label>
              Time
              <input name="time" type="time" defaultValue={rule?.time ?? ''} />
            </label>
          </div>
          <RecurrenceFields
            initial={
              rule?.repeat ?? {
                frequency: kind === 'activity' || kind === 'commitment' ? 'once' : 'daily',
              }
            }
            existingSeries={Boolean(rule?.seriesId)}
            showEndDate={kind !== 'routine'}
          />
        </>
        {kind === 'routine' && (
          <fieldset className="form">
            <legend>Steps</legend>
            {steps.map((step, index) => (
              <div className="routine-step-editor" key={step.key}>
                <div className="routine-step-input">
                  <input
                    aria-label={'Step ' + (index + 1)}
                    placeholder={'Step ' + (index + 1)}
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
                <textarea
                  className="step-instructions"
                  aria-label={'Instructions for step ' + (index + 1)}
                  placeholder="Instructions or a note (optional)"
                  rows={2}
                  maxLength={500}
                  value={step.note ?? ''}
                  onChange={(event) =>
                    setSteps(
                      steps.map((item) =>
                        item.key === step.key ? { ...item, note: event.target.value } : item,
                      ),
                    )
                  }
                />
              </div>
            ))}
            <button
              type="button"
              className="pill add-routine-step"
              disabled={steps.length >= 30}
              onClick={() =>
                setSteps([...steps, { key: crypto.randomUUID(), label: '', note: null }])
              }
            >
              <Plus size={16} aria-hidden="true" /> Add step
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
