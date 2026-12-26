import { Check } from 'lucide-react'
import type { ReactElement } from 'react'
import type { Accent } from '../workspace/workspace-context'
import { useWorkspace } from '../workspace/workspace-context'

const accents = [
  { id: 'olive', label: 'Olive' },
  { id: 'slate', label: 'Slate' },
  { id: 'rose', label: 'Rose' },
] satisfies { id: Accent; label: string }[]

export function AccentPicker(): ReactElement {
  const { accent, setAccent } = useWorkspace()
  return (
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
            <span className="accent-swatch" data-preview={id} aria-hidden="true">
              <Check size={15} />
            </span>
            <span className="accent-label">{label}</span>
          </label>
        ))}
      </div>
      <p id="accent-preview-note">Preview for this visit.</p>
    </fieldset>
  )
}
