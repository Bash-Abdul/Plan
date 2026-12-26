import { CheckCircle2, ListChecks } from 'lucide-react'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { Modal } from '../../shared/ui/planner-ui'
import { RuleEditor } from './rule-editor'
import './routine-creation.css'

export function RoutineCreation({
  simple,
  checklist,
  day,
  defaultCategory,
  close,
}: {
  simple: boolean
  checklist: boolean
  day: string
  defaultCategory?: string
  close: () => void
}): ReactElement {
  const [kind, choose] = useState<'habit' | 'routine' | undefined>(
    simple && checklist ? undefined : simple ? 'habit' : 'routine',
  )
  if (kind) return <RuleEditor draft={{ kind, defaultCategory }} day={day} close={close} />
  return (
    <Modal title="Add a routine or habit" onClose={close}>
      <div className="routine-create-options">
        <p>Choose how you want to follow it.</p>
        <button type="button" onClick={() => choose('habit')}>
          <CheckCircle2 size={21} />
          <span>
            <strong>Simple completion</strong>
            <small>Check it off each time you do it.</small>
          </span>
        </button>
        <button type="button" onClick={() => choose('routine')}>
          <ListChecks size={21} />
          <span>
            <strong>Repeatable checklist</strong>
            <small>Work through the same steps each time.</small>
          </span>
        </button>
      </div>
    </Modal>
  )
}
