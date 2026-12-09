import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { ErrorNotice } from '../../app/feedback'
import { ModulePicker } from './module-picker'
import { MODULES, useSaveModules } from './workspace-api'
import type { ModuleSetting } from './workspace-api'

export function ModuleForm({
  accountId,
  initial,
  onboarding = false,
}: {
  accountId: string
  initial: ModuleSetting[]
  onboarding?: boolean
}) {
  const [edits, setEdits] = useState<ModuleSetting[] | null>(null)
  const draft = edits ?? initial
  const save = useSaveModules(accountId, onboarding)
  const submitting = useRef(false)
  const [saved, setSaved] = useState(false)

  function edit(index: number, patch: Partial<ModuleSetting>): void {
    setSaved(false)
    setEdits((items) =>
      (items ?? initial).map((setting, position) =>
        position === index ? { ...setting, ...patch } : setting,
      ),
    )
  }

  function move(index: number, direction: -1 | 1): void {
    setSaved(false)
    setEdits((items) => {
      const next = (items ?? initial).slice()
      const destination = index + direction
      if (destination < 0 || destination >= next.length) return items
      const [item] = next.splice(index, 1)
      next.splice(destination, 0, item)
      return next
    })
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    setSaved(false)
    try {
      await save.mutateAsync(
        draft.map((item) => ({
          ...item,
          displayLabel: item.displayLabel?.trim() || null,
        })),
      )
      setEdits(null)
      setSaved(true)
    } catch {
      // Leave the draft available for correction or retry.
    } finally {
      submitting.current = false
    }
  }

  const count = draft.filter((item) => item.enabled).length
  const moduleList = (
    <ol className="module-settings">
      {draft.map((module, index) => {
        const label = MODULES[module.moduleId]
        return (
          <li key={module.moduleId} className="module-setting">
            {onboarding ? (
              <span className="module-check">{label}</span>
            ) : (
              <label className="module-check">
                <input
                  type="checkbox"
                  checked={module.enabled}
                  onChange={(event) => edit(index, { enabled: event.target.checked })}
                />
                <span>{label}</span>
              </label>
            )}
            <input
              type="text"
              aria-label={label + ' display name'}
              placeholder={label}
              value={module.displayLabel ?? ''}
              maxLength={60}
              onChange={(event) => edit(index, { displayLabel: event.target.value })}
            />
            <div className="module-order">
              <button
                className="round"
                type="button"
                aria-label={'Move ' + label + ' up'}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp size={15} />
              </button>
              <button
                className="round"
                type="button"
                aria-label={'Move ' + label + ' down'}
                disabled={index === draft.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown size={15} />
              </button>
            </div>
          </li>
        )
      })}
    </ol>
  )

  return (
    <form onSubmit={(event) => void submit(event)} className="form">
      <fieldset className="form" disabled={save.isPending}>
        <legend className="visually-hidden">Optional modules</legend>
        {onboarding ? (
          <>
            <ModulePicker modules={draft} toggle={(index, enabled) => edit(index, { enabled })} />
            <details className="onboarding-customize">
              <summary>Customize names and order</summary>
              {moduleList}
            </details>
            <div className="onboarding-footer">
              <p>Today is always included. Change your picks in Settings anytime.</p>
              <button className="pill primary" type="submit">
                {save.isPending
                  ? 'Saving…'
                  : count === 0
                    ? 'Continue with Today'
                    : `Continue with ${count} ${count === 1 ? 'module' : 'modules'}`}
              </button>
            </div>
          </>
        ) : (
          <>
            <p>Today is always available.</p>
            {moduleList}
            <div className="form-actions">
              <button className="pill primary" type="submit">
                {save.isPending ? 'Saving…' : 'Save workspace'}
              </button>
            </div>
          </>
        )}
      </fieldset>
      {save.error && <ErrorNotice error={save.error} />}
      {saved && <p role="status">Workspace saved.</p>}
    </form>
  )
}
