import type { ReactElement } from 'react'
import { Calendar, CalendarDays, CheckSquare, Clock3, Repeat2 } from 'lucide-react'
import { NavLink, Outlet, useLocation, useOutletContext } from 'react-router'
import type { ModuleSetting } from '../workspace/workspace-api'
import { MODULES } from '../workspace/workspace-api'
import { PlanFilters } from './plan-week-grid'
import './plan.css'

const planNavClass = ({ isActive }: { isActive: boolean }): string =>
  isActive ? 'plan-nav-current' : ''

export function PlanLayout(): ReactElement {
  const modules = useOutletContext<ModuleSetting[]>()
  const { pathname, search } = useLocation()
  const settings = new URLSearchParams(search)
  const dateParams = new URLSearchParams()
  for (const key of ['date', 'holidays']) {
    const value = settings.get(key)
    if (value) dateParams.set(key, value)
  }
  const suffix = dateParams.size ? '?' + dateParams : ''
  const enabled = (id: string) => modules.some((entry) => entry.moduleId === id && entry.enabled)
  const label = (id: 'calendar' | 'tasks') =>
    modules.find(({ moduleId }) => moduleId === id)?.displayLabel ?? MODULES[id]
  const onWeek = pathname.replace(/\/$/, '') === '/plan'
  return (
    <div className="plan-layout">
      <aside className="plan-rail">
        <h2>Plan</h2>
        <nav aria-label="Plan sections">
          <NavLink className={planNavClass} to={'/plan' + suffix} end>
            <CalendarDays size={21} />
            Week
          </NavLink>
          {enabled('calendar') && (
            <NavLink className={planNavClass} to={'/calendar' + suffix}>
              <Calendar size={21} />
              {label('calendar')}
            </NavLink>
          )}
          {enabled('tasks') && (
            <NavLink className={planNavClass} to={'/tasks' + suffix}>
              <CheckSquare size={21} />
              {label('tasks')}
            </NavLink>
          )}
          {(enabled('rules') || enabled('self-care')) && (
            <NavLink className={planNavClass} to={'/plan/routines' + suffix}>
              <Repeat2 size={21} />
              Routines &amp; habits
            </NavLink>
          )}
          {(enabled('tasks') || enabled('rules') || enabled('money') || enabled('notebook')) && (
            <NavLink className={planNavClass} to={'/plan/deadlines' + suffix}>
              <Clock3 size={21} />
              Deadlines
            </NavLink>
          )}
        </nav>
        {onWeek && <PlanFilters modules={modules} />}
      </aside>
      <div className="plan-content">
        <Outlet context={modules} />
      </div>
    </div>
  )
}
