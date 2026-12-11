import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ErrorNotice } from '../../app/feedback'
import { usePlannerWrite } from '../../shared/api/planner-queries'
import { shift } from '../../shared/planner/model'
import { RecurrenceFields, readRepeat } from '../../shared/planner/recurrence-fields'
import type { OccurrenceState } from '../../shared/planner/recurrence-fields'
import { Modal } from '../../shared/ui/planner-ui'
import { ReminderEditor } from '../reminders/reminder-editor'
import { useWorkspace } from '../workspace/workspace-context'
import type { CalendarEvent } from './calendar-api'

export function EventEditor({
  event,
  occurrence,
  day,
  close,
}: {
  event?: CalendarEvent
  occurrence?: CalendarEvent
  day: string
  close: () => void
}) {
  const { preferences } = useWorkspace()
  const [allDay, setAllDay] = useState(event?.allDay ?? true)
  const [confirm, setConfirm] = useState(false)
  const busy = useRef(false)
  const save = usePlannerWrite('calendar')
  const path = '/calendar/events' + (event ? '/' + event.id : '')

  async function submit(formEvent: FormEvent<HTMLFormElement>): Promise<void> {
    formEvent.preventDefault()
    if (busy.current) return
    busy.current = true
    const form = new FormData(formEvent.currentTarget)
    const value = (key: string) => String(form.get(key) ?? '').trim()
    try {
      await save.mutateAsync({
        path,
        method: event ? 'PUT' : 'POST',
        body: {
          repeat: readRepeat(form),
          title: value('title'),
          description: value('description') || null,
          category: value('category') || null,
          allDay,
          ...(allDay
            ? { startsOn: value('firstDate'), endsOn: shift(value('lastDate'), 1) }
            : {
                localStart: value('localStart'),
                localEnd: value('localEnd'),
                timezone: value('timezone'),
              }),
        },
      })
      close()
    } catch {
      // Leave the original draft open when saving fails.
    } finally {
      busy.current = false
    }
  }

  return (
    <Modal title={event ? 'Edit event' : 'Add event'} onClose={close}>
      <form className="form" onSubmit={(e) => void submit(e)}>
        <fieldset className="form" disabled={save.isPending || event?.retired}>
          <label>
            Name
            <input name="title" autoFocus required maxLength={120} defaultValue={event?.title} />
          </label>
          <label className="module-check">
            <input checked={allDay} type="checkbox" onChange={(e) => setAllDay(e.target.checked)} />{' '}
            All day
          </label>
          {allDay ? (
            <div className="fields">
              <label>
                First day
                <input
                  name="firstDate"
                  type="date"
                  required
                  defaultValue={event?.startsOn ?? day}
                />
              </label>
              <label>
                Last day
                <input
                  name="lastDate"
                  type="date"
                  required
                  defaultValue={event?.endsOn ? shift(event.endsOn, -1) : day}
                />
              </label>
            </div>
          ) : (
            <>
              <div className="fields">
                <label>
                  Starts
                  <input
                    name="localStart"
                    type="datetime-local"
                    required
                    defaultValue={event?.localStart ?? day + 'T09:00'}
                  />
                </label>
                <label>
                  Ends
                  <input
                    name="localEnd"
                    type="datetime-local"
                    required
                    defaultValue={event?.localEnd ?? day + 'T10:00'}
                  />
                </label>
              </div>
              <label>
                Timezone
                <input
                  name="timezone"
                  required
                  maxLength={100}
                  defaultValue={event?.timezone ?? preferences.timezone}
                />
              </label>
            </>
          )}
          <label>
            Category
            <input name="category" maxLength={60} defaultValue={event?.category ?? ''} />
          </label>
          <label>
            Notes
            <textarea
              name="description"
              maxLength={4000}
              rows={2}
              defaultValue={event?.description ?? ''}
            />
          </label>
          <RecurrenceFields initial={event?.repeat} existingSeries={Boolean(event?.seriesId)} />
          <div className="form-actions">
            {event && (
              <button
                className="pill danger"
                type="button"
                onClick={() => {
                  if (!confirm) {
                    setConfirm(true)
                    return
                  }
                  save.mutate({ method: 'DELETE', path }, { onSuccess: close })
                }}
              >
                {confirm ? 'Confirm deletion' : 'Delete event'}
              </button>
            )}
            <button className="pill primary">
              {save.isPending ? 'Saving…' : event ? 'Save event' : 'Add event'}
            </button>
          </div>
        </fieldset>
        {save.error && <ErrorNotice error={save.error} />}
      </form>
      {event && occurrence?.occurrenceDate && (
        <div className="form-actions">
          {(['open', 'completed', 'skipped'] as OccurrenceState[])
            .filter((state) => state !== occurrence.occurrenceState)
            .map((state) => (
              <button
                className="pill"
                type="button"
                disabled={save.isPending}
                key={state}
                onClick={() =>
                  save.mutate(
                    {
                      path: path + '/occurrences/' + occurrence.occurrenceDate,
                      method: 'PUT',
                      body: { state },
                    },
                    { onSuccess: close },
                  )
                }
              >
                {state === 'open'
                  ? 'Reopen occurrence'
                  : state === 'completed'
                    ? 'Complete occurrence'
                    : 'Skip occurrence'}
              </button>
            ))}
        </div>
      )}
      {event && !event.retired && (
        <ReminderEditor
          source="event"
          sourceId={event.id}
          repeating={Boolean(event.seriesId)}
          occurrenceDate={occurrence?.occurrenceDate}
        />
      )}
    </Modal>
  )
}
