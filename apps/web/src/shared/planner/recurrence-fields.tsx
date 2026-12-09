import { useState } from 'react'

export const frequencies = ['once', 'daily', 'weekly', 'monthly'] as const
export type OccurrenceState = 'open' | 'completed' | 'skipped'
export interface RepeatRule {
  frequency: (typeof frequencies)[number]
  until?: string | null
  weekdays?: number[]
}

const labels = { once: 'Never', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' }
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function readRepeat(form: FormData): RepeatRule {
  const frequency = frequencies.find((value) => value === form.get('repeat')) ?? 'once'
  const until = String(form.get('repeatUntil') ?? '')
  return {
    frequency,
    until: frequency === 'once' ? null : until || null,
    weekdays: frequency === 'weekly' ? form.getAll('repeatDay').map(Number) : [],
  }
}

export function RecurrenceFields({
  initial,
  existingSeries = false,
}: {
  initial?: RepeatRule | null
  existingSeries?: boolean
}) {
  const [frequency, setFrequency] = useState(initial?.frequency ?? 'once')
  return (
    <>
      <label>
        Repeat
        <select
          name="repeat"
          value={frequency}
          onChange={(event) => {
            const value = frequencies.find((value) => value === event.target.value)
            if (value) setFrequency(value)
          }}
        >
          {frequencies.map((value) => (
            <option key={value} value={value}>
              {labels[value]}
            </option>
          ))}
        </select>
      </label>
      {frequency === 'weekly' && (
        <fieldset>
          <legend>Repeat on</legend>
          <div className="repeat-weekdays">
            {weekdays.map((day, index) => (
              <label className="module-check" key={day}>
                <input
                  type="checkbox"
                  name="repeatDay"
                  value={index}
                  defaultChecked={initial?.weekdays?.includes(index)}
                />
                {day}
              </label>
            ))}
          </div>
          <small>Leave blank to repeat on the start day of the week.</small>
        </fieldset>
      )}
      {frequency !== 'once' && (
        <label>
          Repeat until
          <input name="repeatUntil" type="date" defaultValue={initial?.until ?? ''} />
        </label>
      )}
      {existingSeries && (
        <small>Repeat and timing changes to an existing series start tomorrow.</small>
      )}
    </>
  )
}
