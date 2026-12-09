import { createBrowserRouter, Navigate, useOutletContext } from 'react-router'
import type { RouteObject } from 'react-router'
import type { ComponentType } from 'react'
import { LoginPage, RegisterPage } from '../features/auth/auth-page'
import type { ModuleId, ModuleSetting } from '../features/workspace/workspace-api'
import { domainPreview } from '../shared/planner/preview'
import { NotFound, RouteFailure } from './feedback'
import {
  AccountGate,
  GuestGate,
  ModuleGate,
  OnboardingGate,
  PublicLayout,
  RootLayout,
  Startup,
  WorkspaceGate,
  WorkspaceLayout,
} from './layouts'

type LoadPage = () => Promise<{ Component: ComponentType }>

function lazyContent(load: LoadPage) {
  return {
    lazy: async () => {
      try {
        return await load()
      } catch {
        // Resolve the route even when its chunk fails so the recovery view can mount.
        return { Component: RouteFailure }
      }
    },
    ErrorBoundary: RouteFailure,
  }
}

function moduleRoute(moduleId: ModuleId, load: LoadPage): RouteObject {
  return {
    path: moduleId,
    element: <ModuleGate moduleId={moduleId} />,
    children: [{ index: true, ...lazyContent(load) }],
  }
}

export const router = createBrowserRouter([
  {
    Component: RootLayout,
    ErrorBoundary: RouteFailure,
    HydrateFallback: Startup,
    children: [
      {
        Component: PublicLayout,
        children: [
          {
            Component: GuestGate,
            children: [
              { path: 'login', Component: LoginPage },
              { path: 'register', Component: RegisterPage },
            ],
          },
          { path: '*', Component: NotFound },
        ],
      },
      {
        Component: AccountGate,
        children: [
          { index: true, element: <Navigate to="/today" replace /> },
          {
            Component: PublicLayout,
            children: [
              {
                Component: OnboardingGate,
                children: [
                  {
                    path: 'onboarding',
                    ...lazyContent(async () => ({
                      Component: (await import('../features/workspace/onboarding-page'))
                        .OnboardingPage,
                    })),
                  },
                ],
              },
            ],
          },
          {
            Component: WorkspaceGate,
            children: [
              {
                Component: WorkspaceLayout,
                children: [
                  {
                    path: 'today',
                    ...lazyContent(async () => {
                      const { Today } = await import('../features/today/Today')
                      return {
                        Component: domainPreview(function TodayPreview() {
                          const modules = useOutletContext<ModuleSetting[]>()
                          return (
                            <Today
                              enabledModules={modules
                                .filter((module) => module.enabled)
                                .map((module) => module.moduleId)}
                            />
                          )
                        }),
                      }
                    }),
                  },
                  moduleRoute('tasks', async () => ({
                    Component: domainPreview((await import('../features/tasks/Tasks')).Tasks),
                  })),
                  moduleRoute('calendar', async () => ({
                    Component: domainPreview(
                      (await import('../features/calendar/Calendar')).Calendar,
                    ),
                  })),
                  moduleRoute('groceries', async () => ({
                    Component: domainPreview(
                      (await import('../features/groceries/Groceries')).Groceries,
                    ),
                  })),
                  moduleRoute('self-care', async () => ({
                    Component: domainPreview(
                      (await import('../features/self-care/SelfCare')).SelfCare,
                    ),
                  })),
                  moduleRoute('fitness', async () => ({
                    Component: domainPreview((await import('../features/fitness/Fitness')).Fitness),
                  })),
                  moduleRoute('notebook', async () => ({
                    Component: domainPreview(
                      (await import('../features/notebook/Notebook')).Notebook,
                    ),
                  })),
                  moduleRoute('money', async () => ({
                    Component: domainPreview((await import('../features/money/Money')).Money),
                  })),
                  moduleRoute('rules', async () => ({
                    Component: domainPreview((await import('../features/rules/Rules')).Rules),
                  })),
                  {
                    path: 'settings',
                    ...lazyContent(async () => ({
                      Component: (await import('../features/settings/settings-layout'))
                        .SettingsLayout,
                    })),
                    children: [
                      { index: true, element: <Navigate to="workspace" replace /> },
                      {
                        path: 'workspace',
                        ...lazyContent(async () => ({
                          Component: (await import('../features/settings/workspace-page'))
                            .WorkspacePage,
                        })),
                      },
                      {
                        path: 'preferences',
                        ...lazyContent(async () => ({
                          Component: (await import('../features/settings/preferences-page'))
                            .PreferencesPage,
                        })),
                      },
                      {
                        path: 'profile',
                        ...lazyContent(async () => ({
                          Component: (await import('../features/settings/profile-page'))
                            .ProfilePage,
                        })),
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
])
