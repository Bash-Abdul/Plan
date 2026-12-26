import type { ReactElement } from 'react'
import { Link, Navigate, Outlet, useLocation, useOutletContext } from 'react-router'
import type { ModuleSetting } from '../workspace/workspace-api'
import { spaceTabs, spaces } from './life-spaces'
import type { SpaceId } from './life-spaces'
import './my-life.css'

export function LifeLayout(): ReactElement {
  const modules = useOutletContext<ModuleSetting[]>()
  return (
    <div className="my-life">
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
