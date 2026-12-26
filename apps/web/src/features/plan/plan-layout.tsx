import type { ReactElement } from 'react'
import { Outlet, useOutletContext } from 'react-router'
import type { ModuleSetting } from '../workspace/workspace-api'
import './plan.css'

export function PlanLayout(): ReactElement {
  const modules = useOutletContext<ModuleSetting[]>()
  return (
    <div className="plan-layout">
      <Outlet context={modules} />
    </div>
  )
}
