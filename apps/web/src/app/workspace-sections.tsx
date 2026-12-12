import { ArrowUpRight, HeartPulse, House, Wallet } from 'lucide-react'
import {
  Link,
  Navigate,
  NavLink,
  useLocation,
  useOutletContext,
  useSearchParams,
} from 'react-router'
import { isModuleAvailable, MODULES } from '../features/workspace/workspace-api'
import type { ModuleId, ModuleSetting } from '../features/workspace/workspace-api'

const planModules = new Set<ModuleId>(['calendar', 'tasks'])
const lifeAreas: { name: string; icon: typeof House; modules: readonly ModuleId[] }[] = [
  { name: 'Wellbeing', icon: HeartPulse, modules: ['self-care', 'fitness', 'rules'] },
  { name: 'Home', icon: House, modules: ['groceries'] },
  { name: 'Finances', icon: Wallet, modules: ['money'] },
]

export function activeWorkspaceSection(pathname: string): string | undefined {
  const [, path] = pathname.split('/')
  if (path === 'plan' || path === 'calendar' || path === 'tasks') return 'plan'
  if (path === 'my-life' || lifeAreas.some(({ modules }) => modules.some((id) => id === path)))
    return 'my-life'
  return path
}

function enabledModules(modules: ModuleSetting[]): ModuleSetting[] {
  return modules.filter(({ enabled, moduleId }) => enabled && isModuleAvailable(moduleId))
}

export function WorkspaceSectionLinks({ modules }: { modules: ModuleSetting[] }) {
  const { pathname, search } = useLocation()
  const section = activeWorkspaceSection(pathname)
  if (section !== 'plan' && section !== 'my-life') return null

  const planning = section === 'plan'
  const options = enabledModules(modules).filter(({ moduleId }) =>
    planning ? planModules.has(moduleId) : moduleId !== 'notebook' && !planModules.has(moduleId),
  )
  if (!options.length || ['/plan', '/my-life'].includes(pathname.replace(/\/$/, ''))) return null
  const holidays = new URLSearchParams(search).get('holidays')

  return (
    <nav className="section-links" aria-label={planning ? 'Plan sections' : 'My Life sections'}>
      {!planning && (
        <NavLink to="/my-life" end>
          Overview
        </NavLink>
      )}
      {options.map(({ moduleId, displayLabel }) => (
        <NavLink
          key={moduleId}
          to={
            '/' +
            moduleId +
            (moduleId === 'calendar' && holidays ? '?' + new URLSearchParams({ holidays }) : '')
          }
        >
          {displayLabel ?? MODULES[moduleId]}
        </NavLink>
      ))}
    </nav>
  )
}

export function PlanEntry() {
  const modules = enabledModules(useOutletContext<ModuleSetting[]>())
  const [params] = useSearchParams()
  if (modules.some(({ moduleId }) => moduleId === 'calendar')) {
    const calendar = new URLSearchParams({ view: 'week' })
    const holidays = params.get('holidays')
    if (holidays) calendar.set('holidays', holidays)
    return <Navigate replace to={'/calendar?' + calendar} />
  }
  if (modules.some(({ moduleId }) => moduleId === 'tasks')) return <Navigate replace to="/tasks" />
  return (
    <section className="card stack">
      <h1>Plan</h1>
      <p>Enable Calendar or Tasks to start planning.</p>
      <Link className="pill" to="/settings/workspace">
        Workspace settings
      </Link>
    </section>
  )
}

export function MyLifeEntry() {
  const modules = enabledModules(useOutletContext<ModuleSetting[]>())
  const areas = lifeAreas
    .map((area) => ({
      ...area,
      available: modules.filter(({ moduleId }) => area.modules.includes(moduleId)),
    }))
    .filter(({ available }) => available.length)

  return (
    <>
      <div className="pagehead">
        <h1>My Life</h1>
      </div>
      {areas.length ? (
        <div className="life-area-grid">
          {areas.map(({ name, icon: Icon, available }) => (
            <section className="card life-area" key={name}>
              <h2>
                <Icon size={21} aria-hidden="true" />
                {name}
              </h2>
              <ul>
                {available.map(({ moduleId, displayLabel }) => (
                  <li key={moduleId}>
                    <Link to={'/' + moduleId}>
                      {displayLabel ?? MODULES[moduleId]}
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <section className="card stack">
          <p>Enable a wellbeing, home or finance module to see it here.</p>
          <Link className="pill" to="/settings/workspace">
            Workspace settings
          </Link>
        </section>
      )}
    </>
  )
}
