import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { api, apiVoid } from '../../shared/api/client'
import { Empty } from '../../shared/ui/planner-ui'
import { useWorkspace } from '../workspace/workspace-context'

interface Reminder {
  id: string
  offsetMinutes: number | null
  explicitAt: string | null
  occurrenceDate: string | null
  inApp: boolean
  email: boolean
}

type ReminderMode = 'offset' | 'time'

export function ReminderEditor({
  source,
  sourceId,
  repeating = false,
  occurrenceDate,
  defaultMode = 'offset',
}: {
  source: 'task' | 'event' | 'rule' | 'workout'
  sourceId: string
  repeating?: boolean
  occurrenceDate?: string
  defaultMode?: ReminderMode
}) {
  const { account, preferences } = useWorkspace()
  const headingId = useId()
  const [selected, select] = useState<Reminder | 'new'>()
  const client = useQueryClient()
  const key = ['account', account.id, 'reminders', source, sourceId]
  const list = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      api<Reminder[]>('/reminders?' + new URLSearchParams({ source, sourceId }), {
        accountId: account.id,
        signal,
      }),
  })
  const save = useMutation({
    mutationKey: key,
    mutationFn: ({ id, body }: { id?: string; body?: object }) =>
      apiVoid('/reminders' + (id ? '/' + id : ''), {
        method: body ? (id ? 'PUT' : 'POST') : 'DELETE',
        accountId: account.id,
        body: body && (id ? body : { ...body, source, sourceId }),
      }),
    onSuccess: async () => {
      select(undefined)
      await client.invalidateQueries({ queryKey: key, exact: true })
    },
  })
  const dates = new Intl.DateTimeFormat('sv-SE', {
    timeZone: preferences.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  const editing = selected && selected !== 'new' ? selected : undefined
  const localTime = editing?.explicitAt
    ? dates.format(new Date(editing.explicitAt)).replace(' ', 'T')
    : ''
  const [mode, setMode] = useState<ReminderMode>(defaultMode)
  const [confirm, setConfirm] = useState<string>()

  function start(reminder: Reminder | 'new'): void {
    save.reset()
    setMode(reminder === 'new' ? defaultMode : reminder.explicitAt ? 'time' : 'offset')
    setConfirm(undefined)
    select(reminder)
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (save.isPending) return
    const data = new FormData(event.currentTarget)
    save.mutate({
      id: editing?.id,
      body: {
        ...(mode === 'offset'
          ? { offsetMinutes: Number(data.get('offset')) }
          : {
              localTime: data.get('time'),
              ...(repeating ? { occurrenceDate: data.get('occurrence') } : {}),
            }),
        inApp: data.has('inApp'),
        email: data.has('email'),
      },
    })
  }

  return (
    <section className="editor-section stack" aria-labelledby={headingId}>
      <div className="editor-section-heading">
        <h3 id={headingId}>Reminders</h3>
        {!selected && list.data && list.data.length < 5 && (
          <button className="pill" type="button" onClick={() => start('new')}>
            <Plus size={14} aria-hidden="true" />
            Add reminder
          </button>
        )}
      </div>
      {list.isPending ? (
        <Loading label="Loading reminders…" />
      ) : !list.data ? (
        <RequestFailure error={list.error} retry={() => void list.refetch()} />
      ) : (
        <div className="stack">
          {list.error && <ErrorNotice error={list.error} />}
          {!selected && !list.data.length && <Empty>No reminders yet.</Empty>}
          {list.data.map((reminder) => (
            <div key={reminder.id} className="row">
              <span className="row-title">
                {reminder.explicitAt
                  ? dates.format(new Date(reminder.explicitAt))
                  : reminder.offsetMinutes
                    ? reminder.offsetMinutes + ' min before'
                    : 'At the scheduled time'}
                <small>
                  {[reminder.inApp && 'In app', reminder.email && 'Email']
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </span>
              <button
                className="pill"
                type="button"
                disabled={save.isPending}
                onClick={() => start(reminder)}
              >
                Edit
              </button>
              <button
                className="pill danger"
                type="button"
                disabled={save.isPending}
                onClick={() => {
                  if (confirm === reminder.id) save.mutate({ id: reminder.id })
                  else setConfirm(reminder.id)
                }}
              >
                {confirm === reminder.id ? 'Confirm cancel' : 'Cancel reminder'}
              </button>
            </div>
          ))}
          {selected && (
            <form className="form reminder-form" key={editing?.id ?? 'new'} onSubmit={submit}>
              <fieldset className="form" disabled={save.isPending}>
                <fieldset className="reminder-timing">
                  <legend>When</legend>
                  <div className="reminder-choices">
                    <label>
                      <input
                        type="radio"
                        name="timing"
                        checked={mode === 'time'}
                        onChange={() => setMode('time')}
                      />
                      Specific time
                    </label>
                    <label>
                      <input
                        type="radio"
                        name="timing"
                        checked={mode === 'offset'}
                        onChange={() => setMode('offset')}
                      />
                      Before activity
                    </label>
                  </div>
                </fieldset>
                {mode === 'offset' ? (
                  <label>
                    Minutes before
                    <input
                      name="offset"
                      type="number"
                      min={0}
                      max={10080}
                      step={1}
                      defaultValue={editing?.offsetMinutes ?? 15}
                      required
                    />
                  </label>
                ) : (
                  <>
                    <label>
                      Reminder time ({preferences.timezone})
                      <input name="time" type="datetime-local" defaultValue={localTime} required />
                    </label>
                    {repeating && (
                      <label>
                        Occurrence date
                        <input
                          name="occurrence"
                          type="date"
                          defaultValue={editing?.occurrenceDate ?? occurrenceDate}
                          required
                        />
                      </label>
                    )}
                  </>
                )}
                <fieldset>
                  <legend>Send via</legend>
                  <div className="reminder-choices">
                    <label>
                      <input name="inApp" type="checkbox" defaultChecked={editing?.inApp ?? true} />
                      In-app notification
                    </label>
                    <label>
                      <input
                        name="email"
                        type="checkbox"
                        defaultChecked={editing?.email ?? false}
                      />
                      Email reminder
                    </label>
                  </div>
                </fieldset>
                <p className="muted">
                  Delivery follows your{' '}
                  <Link to="/settings/notifications">notification settings</Link>.
                </p>
                <div className="form-actions">
                  <button className="pill" type="button" onClick={() => select(undefined)}>
                    Cancel
                  </button>
                  <button className="pill primary">
                    {save.isPending ? 'Saving…' : 'Save reminder'}
                  </button>
                </div>
              </fieldset>
            </form>
          )}
          {save.error && <ErrorNotice error={save.error} />}
        </div>
      )}
    </section>
  )
}
