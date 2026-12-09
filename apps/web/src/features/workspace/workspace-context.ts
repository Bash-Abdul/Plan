import { createContext, useContext } from 'react'
import type { Account } from '../auth/session'
import type { Preferences, Theme } from './workspace-api'

export interface WorkspaceIdentity {
  account: Account
  preferences: Preferences
  effectiveTheme: Exclude<Theme, 'system'>
}
export const WorkspaceContext = createContext<WorkspaceIdentity | null>(null)

export function useWorkspace(): WorkspaceIdentity {
  const identity = useContext(WorkspaceContext)
  if (!identity) throw new Error('Workspace identity is required')
  return identity
}
