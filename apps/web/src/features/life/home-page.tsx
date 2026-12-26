import { House } from 'lucide-react'
import type { ReactElement } from 'react'
import { useOutletContext } from 'react-router'
import { usePlannerDate } from '../../shared/planner/planner-date'
import type { ModuleSetting } from '../workspace/workspace-api'
import { HomeUpkeep } from './home-upkeep'
import { HomeOverview, SpaceSetup, WeekControls } from './my-life'

export function HomePage(): ReactElement {
  const modules = useOutletContext<ModuleSetting[]>()
  const enabled = new Set(
    modules.filter((module) => module.enabled).map((module) => module.moduleId),
  )
  const upkeep = enabled.has('tasks') || enabled.has('self-care') || enabled.has('rules')
  const date = usePlannerDate()
  return (
    <div className="life-area-dashboard home-dashboard">
      <div className="life-area-hero">
        <div className="life-heading">
          <span className="life-area-icon">
            <House size={24} aria-hidden="true" />
          </span>
          <div>
            <h1>Home</h1>
            <p>Shopping, meals and household upkeep.</p>
          </div>
        </div>
        <WeekControls date={date} />
      </div>
      {enabled.has('groceries') && (
        <div className="home-area-previews">
          <HomeOverview date={date} enabled={enabled} />
        </div>
      )}
      {upkeep && <HomeUpkeep embedded />}
      {!upkeep && !enabled.has('groceries') && <SpaceSetup />}
    </div>
  )
}
