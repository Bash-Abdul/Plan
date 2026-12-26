import { useEffect, useState, useSyncExternalStore } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { LogOut } from 'lucide-react'
import { Link, Navigate, Outlet, useLocation, useNavigation, useOutletContext } from 'react-router'
import { discardOtherAccounts, useAuthAction, useSession } from '../features/auth/session'
import type { Account } from '../features/auth/session'
import {
  isModuleAvailable,
  MODULES,
  useModules,
  usePreferences,
} from '../features/workspace/workspace-api'
import type { ModuleId, ModuleSetting, Theme } from '../features/workspace/workspace-api'
import { WorkspaceContext, useWorkspace } from '../features/workspace/workspace-context'
import type { Accent } from '../features/workspace/workspace-context'
import { ErrorNotice, Loading, RequestFailure } from './feedback'
import { WorkspaceHeader } from './workspace-header'
import { WorkspaceSidebar } from './workspace-sidebar'

export function Brand() {
  return (
    <Link className="brand" to="/" aria-label="Dayfold home">
      <span>dayfold.</span>
    </Link>
  )
}

export function Startup() {
  return (
    <div className="shell">
      <header>
        <Brand />
      </header>
      <main>
        <Loading label="Opening Dayfold…" />
      </main>
    </div>
  )
}

export function RootLayout() {
  const session = useSession()
  const client = useQueryClient()
  const accountId = session.data?.id
  const { pathname } = useLocation()
  const navigation = useNavigation()

  useEffect(() => discardOtherAccounts(client, accountId), [client, accountId])
  useEffect(() => {
    const main = document.getElementById('main')
    if (main && document.activeElement !== main && !main.contains(document.activeElement)) {
      main.focus({ preventScroll: true })
    }
    window.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="navigation-announcement" role="status">
        {navigation.state !== 'idle' ? 'Opening page…' : ''}
      </div>
      <Outlet />
    </div>
  )
}

export function PublicLayout({ showBrand = true }: { showBrand?: boolean }) {
  return (
    <>
      {showBrand && (
        <header>
          <Brand />
        </header>
      )}
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
    </>
  )
}

export function returnPath(state: unknown): string {
  if (typeof state !== 'object' || state === null || !('returnTo' in state)) return '/today'
  const value = state.returnTo
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\')
  )
    return '/today'
  const pathname = value.split(/[?#]/, 1)[0]
  if (['/', '/login', '/register', '/onboarding'].includes(pathname.replace(/\/$/, '') || '/'))
    return '/today'
  return value
}

export function GuestGate() {
  const session = useSession()
  const location = useLocation()
  if (session.isPending) return <Loading label="Restoring your session…" />
  if (session.data === undefined)
    return <RequestFailure error={session.error} retry={() => void session.refetch()} />
  if (session.data) return <Navigate to={returnPath(location.state)} replace />
  return <Outlet />
}

const darkModeQuery = '(prefers-color-scheme: dark)'

function subscribeToSystemTheme(notify: () => void): () => void {
  const media = window.matchMedia(darkModeQuery)
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}

function getSystemDarkMode(): boolean {
  return window.matchMedia(darkModeQuery).matches
}

function useTheme(theme: Theme | undefined): Exclude<Theme, 'system'> {
  const systemDark = useSyncExternalStore(subscribeToSystemTheme, getSystemDarkMode)
  const effective = theme === 'dark' || (theme === 'system' && systemDark) ? 'dark' : 'light'
  useEffect(() => {
    if (!theme) return
    document.documentElement.dataset.theme = effective
    return () => {
      delete document.documentElement.dataset.theme
    }
  }, [effective, theme])
  return effective
}

function AccountState({ account }: { account: Account }) {
  const preferences = usePreferences(account.id)
  const effectiveTheme = useTheme(preferences.data?.theme)
  const [accent, setAccent] = useState<Accent>('olive')
  useEffect(() => {
    document.documentElement.dataset.accent = accent
    return () => {
      delete document.documentElement.dataset.accent
    }
  }, [accent])
  if (preferences.isPending) return <Startup />
  if (!preferences.data)
    return (
      <div className="shell">
        <header>
          <Brand />
        </header>
        <main>
          <RequestFailure error={preferences.error} retry={() => void preferences.refetch()} />
        </main>
      </div>
    )
  return (
    <WorkspaceContext.Provider
      value={{ account, preferences: preferences.data, effectiveTheme, accent, setAccent }}
    >
      <Outlet />
    </WorkspaceContext.Provider>
  )
}

export function AccountGate() {
  const session = useSession()
  const location = useLocation()
  if (session.isPending) return <Startup />
  if (session.data === undefined)
    return <RequestFailure error={session.error} retry={() => void session.refetch()} />
  if (!session.data)
    return (
      <Navigate
        to="/login"
        replace
        state={{ returnTo: location.pathname + location.search + location.hash }}
      />
    )
  return <AccountState key={session.data.id} account={session.data} />
}

export function OnboardingGate() {
  const { preferences } = useWorkspace()
  const { state } = useLocation()
  return preferences.onboardingCompletedAt ? (
    <Navigate to={returnPath(state)} replace />
  ) : (
    <Outlet />
  )
}

export function WorkspaceGate() {
  const { preferences } = useWorkspace()
  const location = useLocation()
  if (!preferences.onboardingCompletedAt)
    return (
      <Navigate
        to="/onboarding"
        replace
        state={{ returnTo: location.pathname + location.search + location.hash }}
      />
    )
  return <Outlet />
}

export function SignOut() {
  const action = useAuthAction('logout')
  return (
    <>
      <button
        className="pill"
        type="button"
        onClick={() => action.mutate(undefined)}
        disabled={action.isPending}
      >
        <LogOut size={15} /> {action.isPending ? 'Signing out…' : 'Sign out'}
      </button>
      {action.error && <ErrorNotice error={action.error} />}
    </>
  )
}

export function WorkspaceLayout() {
  const { account } = useWorkspace()
  const modules = useModules(account.id)
  const available = modules.data?.modules.filter(({ moduleId }) => isModuleAvailable(moduleId))
  return (
    <>
      <WorkspaceHeader brand={<Brand />} modules={available ?? []} />
      <div className="workspace-frame">
        {modules.data && <WorkspaceSidebar modules={available ?? []} />}
        <main id="main" tabIndex={-1}>
          {modules.isPending ? (
            <Loading label="Loading your workspace…" />
          ) : !modules.data ? (
            <RequestFailure error={modules.error} retry={() => void modules.refetch()} />
          ) : (
            <>
              {modules.isRefetchError && (
                <div className="workspace-notice">
                  <RequestFailure error={modules.error} retry={() => void modules.refetch()} />
                </div>
              )}
              <Outlet context={modules.data.modules} />
            </>
          )}
        </main>
      </div>
    </>
  )
}

export function ModuleGate({ moduleId }: { moduleId: ModuleId }) {
  const modules = useOutletContext<ModuleSetting[]>()
  if (!isModuleAvailable(moduleId)) {
    return (
      <section className="card stack">
        <h1>{MODULES[moduleId]} is not available yet</h1>
        <Link to="/today" className="pill primary">
          Back to Today
        </Link>
      </section>
    )
  }
  if (!modules.some((module) => module.moduleId === moduleId && module.enabled)) {
    return (
      <section className="card stack">
        <h1>{MODULES[moduleId]} is disabled</h1>
        <p>Enable this module in workspace settings to open it.</p>
        <Link to="/settings/profile#capabilities" className="pill primary">
          Workspace settings
        </Link>
      </section>
    )
  }
  return <Outlet />
}
