import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ErrorNotice } from '../../app/feedback'
import { useSavePreferences } from '../workspace/workspace-api'
import type { PreferenceInput, Theme } from '../workspace/workspace-api'
import { useWorkspace } from '../workspace/workspace-context'
import type { Accent } from '../workspace/workspace-context'

const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const themes: Theme[] = ['system', 'light', 'dark']
const accents = [
  { id: 'olive', label: 'Olive' },
  { id: 'slate', label: 'Slate' },
  { id: 'rose', label: 'Rose' },
] satisfies { id: Accent; label: string }[]

export function PreferencesPage() {
  const { account, preferences, accent, setAccent } = useWorkspace()
  const [edits, setEdits] = useState<Partial<PreferenceInput>>({})
  const draft = { ...preferences, ...edits }
  const [saved, setSaved] = useState(false)
  const submitting = useRef(false)
  const save = useSavePreferences(account.id)

  function edit(update: Partial<PreferenceInput>): void {
    setSaved(false)
    setEdits((current) => ({ ...current, ...update }))
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    setSaved(false)
    try {
      const { timezone, locale, currency, theme, firstDayOfWeek } = draft
      await save.mutateAsync({
        timezone: timezone.trim(),
        locale: locale.trim(),
        currency: currency.trim().toUpperCase(),
        theme,
        firstDayOfWeek,
      })
      setEdits({})
      setSaved(true)
    } catch {
      // Keep the draft and present the request error.
    } finally {
      submitting.current = false
    }
  }

  return (
    <section className="card stack">
      <h2>Preferences</h2>
      <form className="form" onSubmit={(event) => void submit(event)}>
        <fieldset className="form" disabled={save.isPending}>
          <label>
            Timezone
            <input
              required
              maxLength={100}
              value={draft.timezone}
              placeholder="Europe/London"
              onChange={(event) => edit({ timezone: event.target.value })}
            />
          </label>
          <label>
            Locale
            <input
              required
              maxLength={100}
              value={draft.locale}
              placeholder="en-GB"
              onChange={(event) => edit({ locale: event.target.value })}
            />
          </label>
          <label>
            Currency
            <input
              required
              minLength={3}
              maxLength={3}
              pattern="[A-Za-z]{3}"
              value={draft.currency}
              onChange={(event) => edit({ currency: event.target.value })}
            />
          </label>
          <label>
            Theme
            <select
              value={draft.theme}
              onChange={(event) => {
                const theme = themes.find((value) => value === event.target.value)
                if (theme) edit({ theme })
              }}
            >
              {themes.map((theme) => (
                <option key={theme} value={theme}>
                  {theme[0].toUpperCase() + theme.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <label>
            First day of the week
            <select
              value={draft.firstDayOfWeek}
              onChange={(event) => edit({ firstDayOfWeek: Number(event.target.value) })}
            >
              {days.map((day, index) => (
                <option key={day} value={index}>
                  {day}
                </option>
              ))}
            </select>
          </label>
          <div className="form-actions">
            <button className="pill primary">
              {save.isPending ? 'Saving…' : 'Save preferences'}
            </button>
          </div>
        </fieldset>
        {save.error && <ErrorNotice error={save.error} />}
        {saved && <p role="status">Preferences saved.</p>}
      </form>
      <fieldset className="accent-picker" aria-describedby="accent-preview-note">
        <legend>Accent colour</legend>
        <div className="accent-options">
          {accents.map(({ id, label }) => (
            <label key={id}>
              <input
                type="radio"
                name="accent"
                checked={accent === id}
                onChange={() => setAccent(id)}
              />
              <span className="accent-swatch" data-preview={id} aria-hidden="true" />
              {label}
            </label>
          ))}
        </div>
        <p id="accent-preview-note">Preview for this visit.</p>
      </fieldset>
    </section>
  )
}
