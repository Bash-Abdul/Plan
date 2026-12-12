import type { FormEvent } from 'react'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { Card } from '../../shared/ui/planner-ui'
import { BrowserPushSettings } from '../notifications/push/browser-push-settings'
import { MODULES } from '../workspace/workspace-api'

interface Preferences {
  enabled: boolean
  level: 'essential' | 'balanced' | 'detailed'
  frequency: 'as-needed' | 'daily' | 'weekly'
  domains: string[]
  morningAt: string | null
  eveningAt: string | null
  weeklyDay: number
  weeklyAt: string | null
  monthly: boolean
  checkInAt: string | null
  stockThreshold: number | null
  quietStart: string | null
  quietEnd: string | null
  inApp: boolean
  email: boolean
  emailBriefings: boolean
  detailedEmailBriefings: boolean
  emailDeadlines: boolean
  emailPayments: boolean
  push: boolean
}

const path = '/assistance/preferences'
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function AssistanceSettings() {
  const query = usePlannerQuery<Preferences>('assistance', path)
  const save = usePlannerWrite('assistance')
  if (query.isPending) return <Loading label="Loading assistance settings…" />
  if (!query.data) return <RequestFailure error={query.error} retry={() => void query.refetch()} />
  const preferences = query.data

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (save.isPending) return
    const form = new FormData(event.currentTarget)
    const value = (key: string) => String(form.get(key) ?? '')
    save.mutate({
      method: 'PUT',
      path,
      body: {
        enabled: form.has('enabled'),
        level: value('level'),
        frequency: value('frequency'),
        domains: form.getAll('domains').map(String),
        morningAt: value('morningAt') || null,
        eveningAt: value('eveningAt') || null,
        weeklyDay: Number(value('weeklyDay')),
        weeklyAt: value('weeklyAt') || null,
        monthly: form.has('monthly'),
        checkInAt: value('checkInAt') || null,
        stockThreshold: value('stockThreshold') === '' ? null : Number(value('stockThreshold')),
        quietStart: value('quietStart') || null,
        quietEnd: value('quietEnd') || null,
        inApp: form.has('inApp'),
        email: form.has('email'),
        emailBriefings: form.has('emailBriefings'),
        detailedEmailBriefings: value('briefingPrivacy') === 'detailed',
        emailDeadlines: form.has('emailDeadlines'),
        emailPayments: form.has('emailPayments'),
        push: form.has('push'),
      },
    })
  }

  return (
    <>
      <Card title="Proactive assistance">
        <form className="form" onSubmit={submit}>
          <fieldset className="form" disabled={save.isPending}>
            <label className="module-check">
              <input type="checkbox" name="enabled" defaultChecked={preferences.enabled} />{' '}
              Automatic assistance
            </label>
            <p className="muted">
              Optional help with upcoming commitments, overdue items and reviews. Manual reminders
              have separate settings.
            </p>
            <div className="fields">
              <label>
                Assistance level
                <select name="level" defaultValue={preferences.level}>
                  <option value="essential">Essential</option>
                  <option value="balanced">Balanced</option>
                  <option value="detailed">Detailed</option>
                </select>
              </label>
              <label>
                Frequency
                <select name="frequency" defaultValue={preferences.frequency}>
                  <option value="as-needed">As needed</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                </select>
              </label>
            </div>
            <fieldset className="form">
              <legend>Include in assistance</legend>
              {Object.entries(MODULES).map(([id, label]) => (
                <label className="module-check" key={id}>
                  <input
                    name="domains"
                    type="checkbox"
                    value={id}
                    defaultChecked={preferences.domains.includes(id)}
                  />{' '}
                  {label}
                </label>
              ))}
            </fieldset>
            <div className="fields">
              <label>
                Morning briefing
                <input name="morningAt" type="time" defaultValue={preferences.morningAt ?? ''} />
              </label>
              <label>
                Evening review
                <input name="eveningAt" type="time" defaultValue={preferences.eveningAt ?? ''} />
              </label>
              <label>
                Weekly review day
                <select name="weeklyDay" defaultValue={preferences.weeklyDay}>
                  {weekdays.map((day, index) => (
                    <option key={day} value={index}>
                      {day}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Weekly review time
                <input name="weeklyAt" type="time" defaultValue={preferences.weeklyAt ?? ''} />
              </label>
              <label>
                Quiet hours start
                <input name="quietStart" type="time" defaultValue={preferences.quietStart ?? ''} />
              </label>
              <label>
                Quiet hours end
                <input name="quietEnd" type="time" defaultValue={preferences.quietEnd ?? ''} />
              </label>
            </div>
            <div className="fields">
              <label>
                Check-in reminder
                <input type="time" name="checkInAt" defaultValue={preferences.checkInAt ?? ''} />
              </label>
              <label>
                Low stock at or below
                <input
                  type="number"
                  name="stockThreshold"
                  min={0}
                  max={100}
                  defaultValue={preferences.stockThreshold ?? ''}
                />
              </label>
            </div>
            <p className="muted">Leave either field blank to turn off that prompt.</p>
            <label className="module-check">
              <input name="monthly" type="checkbox" defaultChecked={preferences.monthly} /> Monthly
              summaries
            </label>
            <label className="module-check">
              <input name="inApp" type="checkbox" defaultChecked={preferences.inApp} /> In-app
              assistance
            </label>
            <label className="module-check">
              <input name="email" type="checkbox" defaultChecked={preferences.email} /> Email
              assistance
            </label>
            <fieldset className="form">
              <legend>Include in planner email</legend>
              <label>
                Briefing privacy
                <select
                  name="briefingPrivacy"
                  defaultValue={preferences.detailedEmailBriefings ? 'detailed' : 'private'}
                >
                  <option value="private">Private summaries</option>
                  <option value="detailed">Detailed briefings</option>
                </select>
              </label>
              <p className="muted">
                Detailed briefings include selected planner titles, dates and times in email.
              </p>

              <label className="module-check">
                <input
                  name="emailBriefings"
                  type="checkbox"
                  defaultChecked={preferences.emailBriefings}
                />{' '}
                Briefings
              </label>
              <label className="module-check">
                <input
                  name="emailDeadlines"
                  type="checkbox"
                  defaultChecked={preferences.emailDeadlines}
                />{' '}
                Task deadlines
              </label>
              <label className="module-check">
                <input
                  name="emailPayments"
                  type="checkbox"
                  defaultChecked={preferences.emailPayments}
                />{' '}
                Payment reminders
              </label>
            </fieldset>
            <label className="module-check">
              <input type="checkbox" name="push" defaultChecked={preferences.push} /> Browser push
            </label>
            <div className="form-actions">
              <button className="pill primary">
                {save.isPending ? 'Saving…' : 'Save assistance settings'}
              </button>
            </div>
          </fieldset>
          {query.error && <ErrorNotice error={query.error} />}
          {save.error && <ErrorNotice error={save.error} />}
          {save.isSuccess && <p role="status">Assistance settings saved.</p>}
        </form>
      </Card>
      <BrowserPushSettings enabled={preferences.push} />
    </>
  )
}
