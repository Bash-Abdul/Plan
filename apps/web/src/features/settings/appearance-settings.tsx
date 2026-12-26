import { Monitor, Moon, Sun } from 'lucide-react'
import type { ReactElement } from 'react'
import { ErrorNotice } from '../../app/feedback'
import { useSavePreferences } from '../workspace/workspace-api'
import type { Theme } from '../workspace/workspace-api'
import { useWorkspace } from '../workspace/workspace-context'
import { AccentPicker } from './accent-picker'

const themes: { id: Theme; label: string; Icon: typeof Sun }[] = [
  { id: 'light', label: 'Light', Icon: Sun },
  { id: 'dark', label: 'Dark', Icon: Moon },
  { id: 'system', label: 'System', Icon: Monitor },
]

export function AppearanceSettings(): ReactElement {
  const { account, preferences } = useWorkspace()
  const save = useSavePreferences(account.id)
  return (
    <>
      <div className="settings-appearance-controls">
        <fieldset className="profile-theme" disabled={save.isPending}>
          <legend>Theme</legend>
          <div className="profile-theme-options">
            {themes.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                className="pill"
                aria-pressed={preferences.theme === id}
                onClick={() => {
                  if (id !== preferences.theme) save.mutate({ theme: id })
                }}
              >
                <Icon size={15} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
        </fieldset>
        <AccentPicker />
      </div>
      {save.error && <ErrorNotice error={save.error} />}
      <p className="profile-status" role="status">
        {save.isPending ? 'Saving theme…' : save.isSuccess ? 'Theme saved.' : ''}
      </p>
    </>
  )
}
