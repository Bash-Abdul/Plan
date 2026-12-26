import { useRef, useState } from 'react'
import type { ReactElement } from 'react'
import {
  BookOpen,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  Clock3,
  Dumbbell,
  House,
  LayoutGrid,
  Leaf,
  ListChecks,
  Menu,
  Repeat2,
  Ruler,
  ShoppingBasket,
  Sun,
  Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { groceryView } from '../features/groceries/grocery-api'
import { lifeHref, spaces, spaceTabs, useLifeSpaces } from '../features/life/life-spaces'
import type { SpaceId } from '../features/life/life-spaces'
import { financeView } from '../features/money/money-api'
import { MODULES } from '../features/workspace/workspace-api'
import type { ModuleId, ModuleSetting } from '../features/workspace/workspace-api'
import { activeWorkspaceSection } from './workspace-sections'

type NavItem = { href: string; label: string; icon: LucideIcon }
type SubnavItem = NavItem & { current: boolean }

const lifeTabIcons = {
  overview: LayoutGrid,
  fitness: Dumbbell,
  'self-care': Leaf,
  records: Ruler,
  shopping: ShoppingBasket,
  meals: CalendarDays,
  upkeep: House,
  transactions: Wallet,
  bills: ListChecks,
  budgets: Wallet,
}

function PlanLinks({
  modules,
  params,
  pathname,
  close,
}: {
  modules: ModuleSetting[]
  params: URLSearchParams
  pathname: string
  close: () => void
}): ReactElement {
  const byId = new Map(modules.map((module) => [module.moduleId, module]))
  const enabled = (...ids: ModuleId[]) => ids.some((id) => byId.get(id)?.enabled)
  const links: NavItem[] = [{ href: '/plan', label: 'Week', icon: CalendarDays }]
  if (enabled('calendar')) {
    links.push({
      href: '/calendar',
      label: byId.get('calendar')?.displayLabel ?? MODULES.calendar,
      icon: CalendarDays,
    })
  }
  if (enabled('tasks')) {
    links.push({
      href: '/tasks',
      label: byId.get('tasks')?.displayLabel ?? MODULES.tasks,
      icon: CheckSquare,
    })
  }
  if (enabled('rules', 'self-care')) {
    links.push({ href: '/plan/routines', label: 'Routines & habits', icon: Repeat2 })
  }
  if (enabled('tasks', 'rules', 'money', 'notebook')) {
    links.push({ href: '/plan/deadlines', label: 'Deadlines', icon: Clock3 })
  }
  const selected = new URLSearchParams()
  for (const key of ['date', 'holidays']) {
    const value = params.get(key)
    if (value) selected.set(key, value)
  }
  const suffix = selected.size ? '?' + selected : ''
  return (
    <SidebarLinks
      label="Plan sections"
      items={links.map((item) => ({
        ...item,
        current: item.href === pathname,
        href: item.href + suffix,
      }))}
      close={close}
    />
  )
}

function SidebarLinks({
  label,
  items,
  close,
}: {
  label: string
  items: SubnavItem[]
  close: () => void
}): ReactElement {
  return (
    <nav aria-label={label} className="workspace-subnav">
      {items.map(({ href, label, icon: Icon, current }) => (
        <Link key={href} to={href} onClick={close} aria-current={current ? 'page' : undefined}>
          <Icon size={16} aria-hidden="true" />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  )
}

function LifeLinks({
  modules,
  params,
  pathname,
  close,
}: {
  modules: ModuleSetting[]
  params: URLSearchParams
  pathname: string
  close: () => void
}): ReactElement {
  const { query } = useLifeSpaces()
  const [, root, area, leaf] = pathname.split('/')
  const activeSpace: SpaceId | undefined =
    root === 'fitness' || root === 'self-care' || area === 'wellbeing'
      ? 'wellbeing'
      : root === 'groceries' || area === 'home'
        ? 'home'
        : root === 'money' || area === 'finances'
          ? 'finances'
          : undefined
  const selectedTab =
    root === 'groceries'
      ? groceryView(params)
      : root === 'money'
        ? financeView(params)
        : root === 'my-life'
          ? (leaf ?? 'overview')
          : root
  const date = params.get('date')
  const visible = query.data?.visible ?? []
  const navigationSpaces =
    activeSpace && !visible.includes(activeSpace) ? [...visible, activeSpace] : visible
  return (
    <nav aria-label="My Life spaces" className="workspace-subnav">
      {navigationSpaces.map((space) => {
        const { Icon, name } = spaces[space]
        const active = space === activeSpace
        const tabs = spaceTabs(space, modules, date)
        return (
          <div key={space} className="workspace-space">
            <Link
              to={lifeHref('/my-life/' + space, date)}
              onClick={close}
              aria-current={active ? (selectedTab === 'overview' ? 'page' : 'location') : undefined}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{name}</span>
            </Link>
            {active && tabs.length > 0 && (
              <SidebarLinks
                label={name + ' sections'}
                items={tabs
                  .filter(({ id }) => id !== 'overview')
                  .map((item) => ({
                    ...item,
                    icon: lifeTabIcons[item.id],
                    current: selectedTab === item.id,
                  }))}
                close={close}
              />
            )}
          </div>
        )
      })}
    </nav>
  )
}

export function WorkspaceSidebar({ modules }: { modules: ModuleSetting[] }): ReactElement {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const location = useLocation()
  const pathname = location.pathname.replace(/\/$/, '')
  const params = new URLSearchParams(location.search)
  const holiday = params.get('holidays')
  const holidayQuery = holiday ? '?' + new URLSearchParams({ holidays: holiday }) : ''
  const active = activeWorkspaceSection(pathname)
  const notebook = modules.find(({ moduleId, enabled }) => moduleId === 'notebook' && enabled)
  const sections = [
    { id: 'today', href: '/today' + holidayQuery, label: 'Today', icon: Sun },
    { id: 'plan', href: '/plan' + holidayQuery, label: 'Plan', icon: CalendarDays },
    {
      id: 'my-life',
      href: lifeHref('/my-life', params.get('date')),
      label: 'My Life',
      icon: LayoutGrid,
    },
  ]
  if (notebook) {
    sections.push({
      id: 'notebook',
      href: '/notebook',
      label: notebook.displayLabel ?? 'Notes',
      icon: BookOpen,
    })
  }
  const close = () => setOpen(false)
  const followLink = () => {
    close()
    if (trigger.current?.offsetParent) {
      document.getElementById('main')?.focus({ preventScroll: true })
    }
  }
  const currentLabel =
    sections.find(({ id }) => id === active)?.label ?? (active === 'settings' ? 'Settings' : 'Menu')

  return (
    <aside
      className="workspace-sidebar"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          close()
          trigger.current?.focus()
        }
      }}
    >
      <button
        type="button"
        className="workspace-sidebar-toggle"
        ref={trigger}
        aria-expanded={open}
        aria-controls="workspace-navigation"
        aria-label="Planner navigation"
        onClick={() => setOpen(!open)}
      >
        <Menu size={19} aria-hidden="true" />
        <span>{currentLabel}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <nav
        id="workspace-navigation"
        aria-label="Planner sections"
        className="workspace-sidebar-nav"
        data-open={open}
      >
        {sections.map(({ id, href, label, icon: Icon }) => (
          <div className="workspace-nav-group" key={id}>
            <Link
              className="workspace-nav-primary"
              to={href}
              onClick={followLink}
              aria-current={active === id ? 'location' : undefined}
            >
              <Icon size={19} aria-hidden="true" />
              <span>{label}</span>
              {(id === 'plan' || id === 'my-life') && <ChevronDown size={14} aria-hidden="true" />}
            </Link>
            {active === id && id === 'plan' && (
              <PlanLinks modules={modules} params={params} pathname={pathname} close={followLink} />
            )}
            {active === id && id === 'my-life' && (
              <LifeLinks modules={modules} params={params} pathname={pathname} close={followLink} />
            )}
          </div>
        ))}
      </nav>
    </aside>
  )
}
