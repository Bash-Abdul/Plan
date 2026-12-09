import {
  CalendarDays,
  Check,
  Dumbbell,
  ListChecks,
  NotebookPen,
  Repeat2,
  ShoppingBasket,
  Sparkles,
  Wallet,
} from 'lucide-react'
import { MODULES } from './workspace-api'
import type { ModuleId, ModuleSetting } from './workspace-api'

const moduleDetails = {
  tasks: { Icon: ListChecks, description: 'Keep track of what needs doing.', tone: 'honey' },
  calendar: { Icon: CalendarDays, description: 'Make time for what matters.', tone: 'sky' },
  groceries: { Icon: ShoppingBasket, description: 'Plan meals and shopping.', tone: 'peach' },
  'self-care': { Icon: Sparkles, description: 'Make time for yourself.', tone: 'rose' },
  fitness: { Icon: Dumbbell, description: 'Plan workouts and track progress.', tone: 'leaf' },
  notebook: { Icon: NotebookPen, description: 'A place for thoughts and ideas.', tone: 'lilac' },
  money: { Icon: Wallet, description: 'Keep bills and spending in view.', tone: 'honey' },
  rules: { Icon: Repeat2, description: 'Build habits that stick.', tone: 'lilac' },
} satisfies Record<ModuleId, { Icon: typeof Check; description: string; tone: string }>

export function ModulePicker({
  modules,
  toggle,
}: {
  modules: ModuleSetting[]
  toggle: (index: number, enabled: boolean) => void
}) {
  return (
    <div className="module-picker">
      {modules.map((module, index) => {
        const { Icon, description, tone } = moduleDetails[module.moduleId]
        return (
          <label className="module-choice" data-tone={tone} key={module.moduleId}>
            <input
              className="module-choice-input"
              type="checkbox"
              checked={module.enabled}
              aria-label={MODULES[module.moduleId]}
              aria-describedby={'module-help-' + module.moduleId}
              onChange={(event) => toggle(index, event.target.checked)}
            />
            <span className="module-choice-top" aria-hidden="true">
              <span className="module-icon">
                <Icon size={20} strokeWidth={1.7} />
              </span>
              <span className="module-selected">
                {module.enabled && <Check size={13} strokeWidth={3} />}
              </span>
            </span>
            <strong>{module.displayLabel ?? MODULES[module.moduleId]}</strong>
            <span id={'module-help-' + module.moduleId}>{description}</span>
          </label>
        )
      })}
    </div>
  )
}
