import { ArrowDown, ArrowUp, EyeOff, Plus, Settings2 } from 'lucide-react'
import type { ReactElement } from 'react'
import { Link } from 'react-router'
import { ErrorNotice } from '../../app/feedback'
import { Modal } from '../../shared/ui/planner-ui'
import type { ModuleId, ModuleSetting } from '../workspace/workspace-api'
import { useSaveModules } from '../workspace/workspace-api'
import { useWorkspace } from '../workspace/workspace-context'
import type { SpaceId } from './life-spaces'
import { spaceIds, spaces } from './life-spaces'

const capabilityNames = {
  wellbeing: { fitness: 'Fitness', 'self-care': 'Self-care', rules: 'Habits and commitments' },
  home: {
    groceries: 'Shopping and meals',
    tasks: 'Household tasks',
    'self-care': 'Household checklists',
    rules: 'Household habits',
  },
  finances: { money: 'Spending, income and bills' },
} satisfies Record<SpaceId, Partial<Record<ModuleId, string>>>

export function LifePersonalisation({
  visible,
  saving,
  error,
  save,
  modules,
  close,
}: {
  visible: SpaceId[]
  saving: boolean
  error: unknown
  save: (visible: SpaceId[]) => void
  modules: ModuleSetting[]
  close: () => void
}): ReactElement {
  const { account } = useWorkspace()
  const capabilities = useSaveModules(account.id)
  const pending = saving || capabilities.isPending
  const order = [...visible, ...spaceIds.filter((id) => !visible.includes(id))]
  function move(index: number, offset: number): void {
    const target = index + offset
    if (pending || target < 0 || target >= visible.length) return
    const copy = [...visible]
    ;[copy[index], copy[target]] = [copy[target], copy[index]]
    save(copy)
  }
  function enable(moduleId: ModuleId): void {
    if (pending) return
    capabilities.mutate(
      modules.map((entry) => (entry.moduleId === moduleId ? { ...entry, enabled: true } : entry)),
    )
  }
  return (
    <Modal title="Manage spaces" onClose={close} className="life-manage">
      <p>
        Hiding a space only changes My Life. Its records, calendar items and reminders stay in
        place.
      </p>
      {Boolean(error) && <ErrorNotice error={error} />}
      {capabilities.error && <ErrorNotice error={capabilities.error} />}
      <fieldset disabled={pending} className="life-space-options">
        {order.map((id, index) => {
          const { name, caption, Icon, modules: available } = spaces[id]
          const shown = visible.includes(id)
          const names: Partial<Record<ModuleId, string>> = capabilityNames[id]
          const unavailable = available.filter(
            (moduleId) => !modules.some((module) => module.moduleId === moduleId && module.enabled),
          )
          return (
            <section key={id} className="life-space-option">
              <div className="life-option-head">
                <Icon size={21} aria-hidden="true" />
                <div>
                  <h3>{name}</h3>
                  <p>
                    {caption}{' '}
                    <span className="life-space-state">{shown ? 'Visible' : 'Hidden'}</span>
                  </p>
                </div>
                <div className="life-inline">
                  {shown && (
                    <>
                      <button
                        type="button"
                        className="round"
                        aria-label={'Move ' + name + ' up'}
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        type="button"
                        className="round"
                        aria-label={'Move ' + name + ' down'}
                        disabled={index === visible.length - 1}
                        onClick={() => move(index, 1)}
                      >
                        <ArrowDown size={15} />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="pill"
                    aria-label={(shown ? 'Hide ' : 'Add ') + name}
                    onClick={() =>
                      save(shown ? visible.filter((space) => id !== space) : [...visible, id])
                    }
                  >
                    {shown ? <EyeOff size={15} /> : <Plus size={15} />}
                    {shown ? 'Hide' : 'Add'}
                  </button>
                </div>
              </div>
              {unavailable.length > 0 && (
                <ul className="life-capability-list" aria-label={name + ' capabilities to enable'}>
                  {unavailable.map((moduleId) => (
                    <li key={moduleId}>
                      <button className="pill" type="button" onClick={() => enable(moduleId)}>
                        Enable {names[moduleId]}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )
        })}
      </fieldset>
      <p>
        Turning off a tool in Profile also hides its calendar items and pauses future reminders.
        Household checklists and habits share those settings with Self-care and Plan.
      </p>
      <Link className="life-text-link" to="/settings/profile#capabilities">
        <Settings2 size={17} aria-hidden="true" /> Planner tools
      </Link>
    </Modal>
  )
}
