import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  Bell,
  CalendarDays,
  ChevronRight,
  Dumbbell,
  ListChecks,
  Moon,
  NotebookPen,
  Repeat2,
  Search,
  Settings,
  ShoppingBasket,
  Sparkles,
  Sun,
  Wallet,
} from 'lucide-react'
import { Link, NavLink } from 'react-router'
import { MODULES, useSavePreferences } from '../features/workspace/workspace-api'
import type { ModuleId, ModuleSetting } from '../features/workspace/workspace-api'
import { useWorkspace } from '../features/workspace/workspace-context'
import { Modal } from '../shared/ui/planner-ui'
import { ErrorNotice } from './feedback'

const moduleIcons = {
  tasks: ListChecks,
  calendar: CalendarDays,
  groceries: ShoppingBasket,
  'self-care': Sparkles,
  fitness: Dumbbell,
  notebook: NotebookPen,
  money: Wallet,
  rules: Repeat2,
} satisfies Record<ModuleId, typeof Sun>

function PlannerSearch({ modules, close }: { modules: ModuleSetting[]; close: () => void }) {
  const [query, setQuery] = useState('')
  const search = query.trim().toLowerCase()
  const pages = [
    { path: '/today', label: 'Today', keywords: 'dashboard' },
    ...modules.map(({ moduleId, displayLabel }) => ({
      path: '/' + moduleId,
      label: displayLabel ?? MODULES[moduleId],
      keywords: MODULES[moduleId],
    })),
    { path: '/settings', label: 'Settings', keywords: 'preferences theme profile workspace' },
  ]
  const matches = pages.filter(({ label, keywords }) =>
    (label + ' ' + keywords).toLowerCase().includes(search),
  )
  return (
    <Modal title="Search planner" onClose={close}>
      <div className="form">
        <label>
          Find a section
          <input
            type="search"
            autoFocus
            placeholder="Try Calendar or Settings…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {matches.length ? (
          <ul className="planner-search-results">
            {matches.map(({ path, label }) => (
              <li key={path}>
                <Link to={path} onClick={close}>
                  {label}
                  <ChevronRight size={16} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status" className="empty">
            No matching sections.
          </p>
        )}
      </div>
    </Modal>
  )
}

export function WorkspaceHeader({
  brand,
  modules,
}: {
  brand: ReactNode
  modules: ModuleSetting[]
}) {
  const { account, effectiveTheme } = useWorkspace()
  const save = useSavePreferences(account.id)
  const [dialog, setDialog] = useState<'search' | 'reminders' | null>(null)
  const activeModules = modules.filter(({ enabled }) => enabled)
  const nextTheme = effectiveTheme === 'dark' ? 'light' : 'dark'
  const themeLabel = 'Switch to ' + nextTheme + ' mode'

  return (
    <>
      <header className="workspace-header">
        {brand}
        <nav aria-label="Planner sections" className="workspace-nav">
          <NavLink to="/today" data-section="today">
            <Sun size={15} aria-hidden="true" />
            <span>Today</span>
          </NavLink>
          {activeModules.map(({ moduleId, displayLabel }) => {
            const Icon = moduleIcons[moduleId]
            return (
              <NavLink key={moduleId} to={'/' + moduleId} data-section={moduleId}>
                <Icon size={15} aria-hidden="true" />
                <span>{displayLabel ?? MODULES[moduleId]}</span>
              </NavLink>
            )
          })}
        </nav>
        <div className="utilities workspace-tools">
          <button
            type="button"
            className="round"
            title="Search planner"
            aria-label="Search planner"
            aria-haspopup="dialog"
            onClick={() => setDialog('search')}
          >
            <Search size={17} />
          </button>
          <button
            type="button"
            className="round"
            title="Reminders"
            aria-label="Open reminders"
            aria-haspopup="dialog"
            onClick={() => setDialog('reminders')}
          >
            <Bell size={17} />
          </button>
          <button
            type="button"
            className="round"
            title={themeLabel}
            aria-label={themeLabel}
            disabled={save.isPending}
            onClick={() => save.mutate({ theme: nextTheme })}
          >
            {nextTheme === 'light' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <NavLink to="/settings" className="round" title="Settings" aria-label="Settings">
            <Settings size={17} />
          </NavLink>
        </div>
      </header>
      {save.error && (
        <div className="workspace-notice">
          <ErrorNotice error={save.error} />
        </div>
      )}
      {dialog === 'search' && (
        <PlannerSearch modules={activeModules} close={() => setDialog(null)} />
      )}
      {dialog === 'reminders' && (
        <Modal title="Reminders" onClose={() => setDialog(null)}>
          <p className="empty">Planner reminders will appear here once they’re connected.</p>
          <Link className="pill" to="/today" onClick={() => setDialog(null)}>
            Go to Today
          </Link>
        </Modal>
      )}
    </>
  )
}
