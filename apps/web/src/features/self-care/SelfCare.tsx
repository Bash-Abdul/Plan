import { Plus } from 'lucide-react'
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { usePlannerDate } from '../../shared/planner/planner-date'
import { Segment } from '../../shared/ui/planner-ui'
import { lifeHref } from '../life/life-spaces'
import { RuleWorkspace } from '../rules/Rules'
import { RoutineCreation } from '../rules/routine-creation'
import { useModules } from '../workspace/workspace-api'
import { useWorkspace } from '../workspace/workspace-context'
import { Products } from './products'
import './self-care.css'

export function SelfCare(): ReactElement {
  const [params, setParams] = useSearchParams()
  const { account } = useWorkspace()
  const { day } = usePlannerDate()
  const { data } = useModules(account.id)
  const simple =
    data?.modules.some(({ moduleId, enabled }) => moduleId === 'rules' && enabled) ?? false
  const [creating, create] = useState(false)
  const current = params.get('view')
  const view = current === 'products' ? 'Products' : 'Routines'

  if (current === 'check-ins') {
    return <Navigate replace to={lifeHref('/today', params.get('date')) + '#trackers'} />
  }

  function setView(next: 'Routines' | 'Products'): void {
    const updated = new URLSearchParams(params)
    if (next === 'Products') updated.set('view', 'products')
    else updated.delete('view')
    updated.delete('record')
    setParams(updated)
  }

  function heading(action: ReactNode): ReactElement {
    return (
      <div className="life-heading">
        <div>
          <h1>Self-care</h1>
          <p>Follow daily routines and keep track of your care products.</p>
        </div>
        <div className="life-heading-actions">
          <Segment values={['Routines', 'Products']} value={view} onChange={setView} />
          {action}
        </div>
      </div>
    )
  }

  return (
    <div className="self-care-page">
      {view === 'Routines' ? (
        <>
          {heading(
            <button className="pill primary" type="button" onClick={() => create(true)}>
              <Plus size={16} aria-hidden="true" />{' '}
              {simple ? 'Add routine or habit' : 'Add routine'}
            </button>,
          )}
          <RuleWorkspace section="self-care" excludeHousehold />
          {simple && (
            <Link
              className="life-text-link section-gap"
              to={lifeHref('/plan/routines', day, { section: 'rules' })}
            >
              View habits in Plan
            </Link>
          )}
        </>
      ) : (
        <Products heading={heading} />
      )}
      {creating && (
        <RoutineCreation simple={simple} checklist day={day} close={() => create(false)} />
      )}
    </div>
  )
}
