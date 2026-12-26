import { Navigate, useLocation } from 'react-router'
import type { ReactElement } from 'react'

export function RulesAlias(): ReactElement {
  const { search, hash } = useLocation()
  const next = new URLSearchParams(search)
  next.set('section', 'rules')
  return <Navigate replace to={'/plan/routines?' + next + hash} />
}
