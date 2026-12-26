import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  CalendarDays,
  ChevronRight,
  LayoutGrid,
  Moon,
  BookOpen,
  Search,
  Settings,
  Sun,
  UserRound,
} from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { NotificationBell } from '../features/notifications/notification-center'
import { MODULES, useSavePreferences } from '../features/workspace/workspace-api'
import type { ModuleSetting } from '../features/workspace/workspace-api'
import { useWorkspace } from '../features/workspace/workspace-context'
import { Modal } from '../shared/ui/planner-ui'
import { ErrorNotice } from './feedback'
import { activeWorkspaceSection } from './workspace-sections'

function PlannerSearch({ modules, close }: { modules: ModuleSetting[]; close: () => void }) {
  const [query, setQuery] = useState('')
  const search = query.trim().toLowerCase()
  const pages = [
    { path: '/today', label: 'Today', keywords: 'dashboard' },
    { path: '/plan', label: 'Plan', keywords: 'weekly planning' },
    { path: '/my-life', label: 'My Life', keywords: 'wellbeing home finances' },
    ...modules.map(({ moduleId, displayLabel }) => ({
      path: moduleId === 'rules' ? '/plan/routines?section=rules' : '/' + moduleId,
      label: displayLabel ?? MODULES[moduleId],
      keywords: moduleId === 'notebook' ? 'notebook notes' : MODULES[moduleId],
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

function AccountMenu({ name }: { name: string }) {
  const menu = useRef<HTMLDetailsElement>(null)
  const trigger = useRef<HTMLElement>(null)
  const close = () => menu.current?.removeAttribute('open')

  return (
    <details
      className="workspace-account"
      ref={menu}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && event.currentTarget.open) {
          close()
          trigger.current?.focus()
        }
      }}
    >
      <summary
        className="account-avatar"
        ref={trigger}
        aria-label="Account menu"
        title="Account menu"
      >
        {[...name.trim()][0]?.toLocaleUpperCase() || 'D'}
      </summary>
      <div className="account-menu">
        <Link to="/settings/profile" onClick={close}>
          <UserRound size={17} aria-hidden="true" />
          Profile
        </Link>
        <Link to="/settings" onClick={close}>
          <Settings size={17} aria-hidden="true" />
          Settings
        </Link>
      </div>
    </details>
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
  const [dialog, setDialog] = useState<'search' | null>(null)
  const { pathname, search } = useLocation()
  const holidaySetting = new URLSearchParams(search).get('holidays')
  const holidayQuery = holidaySetting ? '?' + new URLSearchParams({ holidays: holidaySetting }) : ''
  const activeModules = modules.filter(({ enabled }) => enabled)
  const notebook = activeModules.find(({ moduleId }) => moduleId === 'notebook')
  const activeSection = activeWorkspaceSection(pathname)
  const sections = [
    { id: 'today', href: '/today' + holidayQuery, label: 'Today', icon: Sun },
    { id: 'plan', href: '/plan' + holidayQuery, label: 'Plan', icon: CalendarDays },
    { id: 'my-life', href: '/my-life', label: 'My Life', icon: LayoutGrid },
    ...(notebook
      ? [
          {
            id: 'notebook',
            href: '/notebook',
            label: notebook.displayLabel ?? 'Notes',
            icon: BookOpen,
          },
        ]
      : []),
  ]
  const nextTheme = effectiveTheme === 'dark' ? 'light' : 'dark'
  const themeLabel = 'Switch to ' + nextTheme + ' mode'

  return (
    <>
      <header className="workspace-header v2-workspace-header">
        {brand}
        <nav aria-label="Planner sections" className="workspace-nav">
          {sections.map(({ id, href, label, icon: Icon }) => (
            <Link key={id} to={href} aria-current={activeSection === id ? 'location' : undefined}>
              <Icon size={19} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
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
          <NotificationBell />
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
          <AccountMenu name={account.name} />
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
    </>
  )
}
