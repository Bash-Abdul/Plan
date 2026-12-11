import type { ReactNode } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { RuleWorkspace } from '../rules/Rules'
import { Segment } from '../../shared/ui/planner-ui'
import { Products } from './products'
import './self-care.css'

export function SelfCare() {
  const [params, setParams] = useSearchParams()
  const current = params.get('view')
  const view = current === 'products' ? 'Products' : 'Routines'

  if (current === 'check-ins') {
    const date = params.get('date')
    return (
      <Navigate
        replace
        to={'/today' + (date ? '?' + new URLSearchParams({ date }) : '') + '#trackers'}
      />
    )
  }

  function setView(next: 'Routines' | 'Products'): void {
    const updated = new URLSearchParams(params)
    if (next === 'Products') updated.set('view', 'products')
    else updated.delete('view')
    updated.delete('record')
    setParams(updated)
  }

  function heading(action: ReactNode) {
    return (
      <div className="pagehead">
        <h1>Self-care</h1>
        <div className="planner-heading-actions">
          <Segment values={['Routines', 'Products']} value={view} onChange={setView} />
          {action}
        </div>
      </div>
    )
  }

  return (
    <div className="self-care-page">
      {view === 'Routines' ? (
        <RuleWorkspace section="self-care" heading={heading} />
      ) : (
        <Products heading={heading} />
      )}
    </div>
  )
}
