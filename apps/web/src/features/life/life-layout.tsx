import {
  ArrowLeft,
  CalendarDays,
  Dumbbell,
  House,
  LayoutGrid,
  Leaf,
  ListChecks,
  Ruler,
  ShoppingBasket,
  Wallet,
} from 'lucide-react'
import type { ReactElement } from 'react'
import { Link, Navigate, Outlet, useLocation, useOutletContext } from 'react-router'
import { groceryView } from '../groceries/grocery-api'
import { financeView } from '../money/money-api'
import type { ModuleSetting } from '../workspace/workspace-api'
import { lifeHref, spaceTabs, spaces } from './life-spaces'
import type { SpaceId } from './life-spaces'
import './my-life.css'

const tabIcons = {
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
} as const

export function LifeLayout(): ReactElement {
  const modules = useOutletContext<ModuleSetting[]>()
  const { pathname, search } = useLocation()
  const [, root, area] = pathname.replace(/\/$/, '').split('/')
  const params = new URLSearchParams(search)
  const space =
    root === 'fitness' || root === 'self-care' || area === 'wellbeing'
      ? 'wellbeing'
      : root === 'groceries' || area === 'home'
        ? 'home'
        : root === 'money' || area === 'finances'
          ? 'finances'
          : undefined
  const current =
    root === 'groceries'
      ? groceryView(params)
      : root === 'money'
        ? financeView(params)
        : root === 'my-life' &&
            (pathname.replace(/\/$/, '').endsWith('/wellbeing') ||
              pathname.replace(/\/$/, '').endsWith('/home'))
          ? 'overview'
          : pathname.replace(/\/$/, '').split('/').at(-1)
  const date = params.get('date')
  const overview = date ? '/my-life?' + new URLSearchParams({ date }) : '/my-life'
  return (
    <div className="my-life">
      {space && (
        <div className="life-workspace-nav">
          <Link className="life-back" to={overview}>
            <ArrowLeft size={15} aria-hidden="true" /> My Life
          </Link>
          <nav className="life-workspace-tabs" aria-label={spaces[space].name + ' sections'}>
            {space !== 'finances' && (
              <Link
                to={lifeHref('/my-life/' + space, date)}
                aria-current={current === 'overview' ? 'page' : undefined}
              >
                <LayoutGrid size={15} aria-hidden="true" /> Overview
              </Link>
            )}
            {spaceTabs(space, modules, date).map(({ id, href, label }) => {
              const Icon = tabIcons[id]
              return (
                <Link key={id} to={href} aria-current={current === id ? 'page' : undefined}>
                  <Icon size={15} aria-hidden="true" /> {label}
                </Link>
              )
            })}
          </nav>
        </div>
      )}
      <Outlet context={modules} />
    </div>
  )
}

function SpaceEntry({ space }: { space: SpaceId }): ReactElement {
  const modules = useOutletContext<ModuleSetting[]>()
  const { search, hash } = useLocation()
  const original = new URLSearchParams(search)
  const first = spaceTabs(space, modules, original.get('date'))[0]
  if (!first) {
    return (
      <div className="life-empty">
        <h1>{spaces[space].name}</h1>
        <p>Enable a capability to use this space.</p>
        <Link className="pill" to="/my-life?manage=spaces">
          Manage spaces
        </Link>
      </div>
    )
  }
  const [path, query] = first.href.split('?')
  const next = new URLSearchParams(query)
  original.forEach((value, key) => next.set(key, value))
  return <Navigate replace to={path + (next.size ? '?' + next : '') + hash} />
}

export function FinancesAlias(): ReactElement {
  return <SpaceEntry space="finances" />
}
