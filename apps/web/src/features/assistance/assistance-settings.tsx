import { CalendarDays, ListChecks, Mail, Moon, Sparkles } from 'lucide-react'
import type { FormEvent, ReactElement } from 'react'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { SettingsCard, SettingsGlyph } from '../settings/settings-card'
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

export function AssistanceSettings(): ReactElement {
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
      <form className="assistance-form" onSubmit={submit}>
        <fieldset className="assistance-fields" disabled={save.isPending}>
          <legend className="visually-hidden">Assistance settings</legend>
          <section className="assistance-intro profile-card" aria-labelledby="assistance-title">
            <div className="settings-card-head">
              <SettingsGlyph icon={Sparkles} />
              <div>
                <h2 id="assistance-title">Proactive assistance</h2>
                <p>Get a heads-up about upcoming plans, overdue items and reviews.</p>
              </div>
            </div>
            <label className="assistance-master settings-switch-row">
              <strong>Automatic assistance</strong>
              <input
                type="checkbox"
                name="enabled"
                className="settings-switch"
                defaultChecked={preferences.enabled}
              />
            </label>
          </section>

          <div className="settings-grid assistance-grid">
            <SettingsCard title="What Dayfold watches" icon={ListChecks} tone="olive">
              <div className="assistance-input-grid">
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
              <fieldset className="assistance-check-group">
                <legend>Include in assistance</legend>
                <div className="assistance-choices">
                  {Object.entries(MODULES).map(([id, label]) => (
                    <label className="assistance-choice" key={id}>
                      <input
                        name="domains"
                        type="checkbox"
                        value={id}
                        defaultChecked={preferences.domains.includes(id)}
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
            </SettingsCard>

            <SettingsCard title="Delivery & email privacy" icon={Mail} tone="rose">
              <div className="assistance-choices assistance-channels">
                <label className="assistance-choice">
                  <input name="inApp" type="checkbox" defaultChecked={preferences.inApp} /> In-app
                  assistance
                </label>
                <label className="assistance-choice">
                  <input name="email" type="checkbox" defaultChecked={preferences.email} /> Email
                  assistance
                </label>
                <label className="assistance-choice">
                  <input name="push" type="checkbox" defaultChecked={preferences.push} /> Browser
                  push
                </label>
              </div>
              <fieldset className="assistance-check-group">
                <legend>Include in planner email</legend>
                <label className="assistance-select">
                  Briefing privacy
                  <select
                    name="briefingPrivacy"
                    defaultValue={preferences.detailedEmailBriefings ? 'detailed' : 'private'}
                  >
                    <option value="private">Private summaries</option>
                    <option value="detailed">Detailed briefings</option>
                  </select>
                </label>
                <p className="profile-caption">
                  Detailed briefings include selected planner titles, dates and times.
                </p>
                <div className="assistance-choices">
                  <label className="assistance-choice">
                    <input
                      name="emailBriefings"
                      type="checkbox"
                      defaultChecked={preferences.emailBriefings}
                    />{' '}
                    Briefings
                  </label>
                  <label className="assistance-choice">
                    <input
                      name="emailDeadlines"
                      type="checkbox"
                      defaultChecked={preferences.emailDeadlines}
                    />{' '}
                    Task deadlines
                  </label>
                  <label className="assistance-choice">
                    <input
                      name="emailPayments"
                      type="checkbox"
                      defaultChecked={preferences.emailPayments}
                    />{' '}
                    Payment reminders
                  </label>
                </div>
              </fieldset>
            </SettingsCard>

            <SettingsCard
              title="Briefings & reviews"
              icon={CalendarDays}
              tone="sand"
              description="Leave a time blank to skip that briefing or review."
            >
              <div className="assistance-input-grid">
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
              </div>
              <label className="assistance-choice assistance-single">
                <input name="monthly" type="checkbox" defaultChecked={preferences.monthly} />{' '}
                Monthly summaries
              </label>
            </SettingsCard>

            <SettingsCard
              title="Quiet hours & prompts"
              icon={Moon}
              tone="slate"
              description="Leave a field blank to turn off that prompt."
            >
              <div className="assistance-input-grid">
                <label>
                  Quiet hours start
                  <input
                    name="quietStart"
                    type="time"
                    defaultValue={preferences.quietStart ?? ''}
                  />
                </label>
                <label>
                  Quiet hours end
                  <input name="quietEnd" type="time" defaultValue={preferences.quietEnd ?? ''} />
                </label>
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
            </SettingsCard>
          </div>
          <div className="assistance-save">
            <div>
              {query.error && <ErrorNotice error={query.error} />}
              {save.error && <ErrorNotice error={save.error} />}
              <p role="status" className="profile-status">
                {save.isSuccess ? 'Assistance settings saved.' : ''}
              </p>
            </div>
            <button className="pill primary" type="submit">
              {save.isPending ? 'Saving…' : 'Save assistance settings'}
            </button>
          </div>
        </fieldset>
      </form>
      <BrowserPushSettings enabled={preferences.push} />
    </>
  )
}
