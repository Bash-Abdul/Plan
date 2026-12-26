import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ErrorNotice } from '../../app/feedback'
import { useSavePreferences } from '../workspace/workspace-api'
import type { PreferenceInput } from '../workspace/workspace-api'
import { useWorkspace } from '../workspace/workspace-context'
import type { ReactElement } from 'react'

type Region = Pick<PreferenceInput, 'timezone' | 'locale' | 'currency'>

export function RegionalPreferences(): ReactElement {
  const { account, preferences } = useWorkspace()
  const [edits, setEdits] = useState<Partial<Region>>({})
  const draft = { ...preferences, ...edits }
  const [saved, setSaved] = useState(false)
  const submitting = useRef(false)
  const save = useSavePreferences(account.id)

  function edit(update: Partial<Region>): void {
    setSaved(false)
    setEdits((current) => ({ ...current, ...update }))
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    setSaved(false)
    try {
      const { timezone, locale, currency } = draft
      await save.mutateAsync({
        timezone: timezone.trim(),
        locale: locale.trim(),
        currency: currency.trim().toUpperCase(),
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
    <form className="form" onSubmit={(event) => void submit(event)}>
      <fieldset className="form" disabled={save.isPending}>
        <label>
          Time zone
          <input
            required
            maxLength={100}
            value={draft.timezone}
            placeholder="Europe/London"
            onChange={(event) => edit({ timezone: event.target.value })}
          />
        </label>
        <label>
          Language and region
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
        <div className="form-actions">
          <button className="pill primary">
            {save.isPending ? 'Saving…' : 'Save preferences'}
          </button>
        </div>
      </fieldset>
      {save.error && <ErrorNotice error={save.error} />}
      {saved && <p role="status">Preferences saved.</p>}
    </form>
  )
}
