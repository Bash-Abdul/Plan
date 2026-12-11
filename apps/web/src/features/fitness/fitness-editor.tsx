import { useState } from 'react'
import type { FormEvent } from 'react'
import { ErrorNotice } from '../../app/feedback'
import { usePlannerWrite } from '../../shared/api/planner-queries'
import { Modal } from '../../shared/ui/planner-ui'
import { ReminderEditor } from '../reminders/reminder-editor'
import type { Measurement, WorkoutPlan } from './fitness-api'

export type FitnessDraft =
  | { kind: 'plan'; day: string; plan?: WorkoutPlan }
  | { kind: 'log'; day: string }
  | { kind: 'measurement'; day: string; measurement?: Measurement }

export function FitnessEditor({ draft, close }: { draft: FitnessDraft; close: () => void }) {
  const save = usePlannerWrite('fitness')
  const [confirm, setConfirm] = useState(false)
  const plan = draft.kind === 'plan' ? draft.plan : undefined
  const measurement = draft.kind === 'measurement' ? draft.measurement : undefined
  const id = plan?.id ?? measurement?.id
  const path =
    '/fitness/' +
    (draft.kind === 'plan' ? 'plans' : draft.kind === 'log' ? 'logs' : 'measurements') +
    (id ? '/' + id : '')
  const title =
    draft.kind === 'measurement'
      ? 'Health entry'
      : draft.kind === 'log'
        ? 'Log workout'
        : plan
          ? 'Edit workout'
          : 'Plan workout'

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (save.isPending) return
    const form = new FormData(event.currentTarget)
    const value = (key: string) => String(form.get(key) ?? '').trim()
    const date = value('date')
    const body =
      draft.kind === 'measurement'
        ? { date, name: value('name'), amount: value('amount'), unit: value('unit') }
        : {
            date,
            title: value('title'),
            category: plan?.category ?? null,
            time: value('time') || null,
            duration: Number(value('duration')),
            note: value('note') || null,
          }
    save.mutate({ path, method: id ? 'PUT' : 'POST', body }, { onSuccess: close })
  }

  return (
    <Modal title={title} onClose={close}>
      <form className="form" onSubmit={submit}>
        <fieldset className="form" disabled={save.isPending}>
          {draft.kind === 'measurement' ? (
            <>
              <label>
                Metric
                <input
                  name="name"
                  autoFocus
                  required
                  maxLength={60}
                  placeholder="Weight, for example"
                  defaultValue={measurement?.name}
                />
              </label>
              <label>
                Value
                <input
                  name="amount"
                  inputMode="decimal"
                  pattern="(?:0|[1-9][0-9]{0,7})(?:\.[0-9]{1,4})?"
                  required
                  defaultValue={measurement?.amount}
                />
              </label>
              <label>
                Unit
                <input
                  name="unit"
                  required
                  maxLength={30}
                  placeholder="kg, for example"
                  defaultValue={measurement?.unit}
                />
              </label>
            </>
          ) : (
            <>
              <label>
                Name
                <input name="title" autoFocus required maxLength={120} defaultValue={plan?.title} />
              </label>
              <div className="fields">
                <label>
                  Time
                  <input name="time" type="time" defaultValue={plan?.time ?? ''} />
                </label>
                <label>
                  Duration in minutes
                  <input
                    name="duration"
                    type="number"
                    min={1}
                    max={1440}
                    required
                    defaultValue={plan?.duration ?? 30}
                  />
                </label>
              </div>
              <label>
                Notes
                <textarea name="note" maxLength={500} defaultValue={plan?.note ?? ''} />
              </label>
            </>
          )}
          <label>
            Date
            <input
              name="date"
              type="date"
              required
              defaultValue={plan?.date ?? measurement?.date ?? draft.day}
            />
          </label>
          <div className="form-actions">
            {id && (
              <button
                type="button"
                className="pill danger"
                onClick={() => {
                  if (!confirm) return setConfirm(true)
                  save.mutate({ path, method: 'DELETE' }, { onSuccess: close })
                }}
              >
                {confirm ? 'Confirm deletion' : plan ? 'Delete plan' : 'Delete entry'}
              </button>
            )}
            <button className="pill primary">{save.isPending ? 'Saving…' : 'Save'}</button>
          </div>
        </fieldset>
        {save.error && <ErrorNotice error={save.error} />}
      </form>
      {plan && !plan.logged && <ReminderEditor source="workout" sourceId={plan.id} />}
    </Modal>
  )
}
