import { createContext, useContext } from 'react'
import type { Account } from '../auth/session'
import type { Preferences, Theme } from './workspace-api'

export type Accent = 'olive' | 'slate' | 'rose'

export interface WorkspaceIdentity {
  account: Account
  preferences: Preferences
  effectiveTheme: Exclude<Theme, 'system'>
  accent: Accent
  setAccent: (accent: Accent) => void
}
export const WorkspaceContext = createContext<WorkspaceIdentity | null>(null)

export function useWorkspace(): WorkspaceIdentity {
  const identity = useContext(WorkspaceContext)
  if (!identity) throw new Error('Workspace identity is required')
  return identity
}
