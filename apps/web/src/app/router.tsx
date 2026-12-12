import { createBrowserRouter, Navigate } from 'react-router'
import type { RouteObject } from 'react-router'
import type { ComponentType } from 'react'
import { LoginPage, RegisterPage } from '../features/auth/auth-page'
import type { ModuleId } from '../features/workspace/workspace-api'
import { NotFound, RouteFailure } from './feedback'
import { MyLifeEntry, PlanEntry } from './workspace-sections'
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
          {
            path: 'forgot-password',
            ...lazyContent(async () => ({
              Component: (await import('../features/auth/account-security')).ForgotPassword,
            })),
          },
          {
            path: 'reset-password',
            ...lazyContent(async () => ({
              Component: (await import('../features/auth/account-security')).ResetPassword,
            })),
          },
          {
            path: 'verify-email',
            ...lazyContent(async () => ({
              Component: (await import('../features/auth/account-security')).VerifyEmail,
            })),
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
                  { path: 'plan', Component: PlanEntry },
                  { path: 'my-life', Component: MyLifeEntry },
                  {
                    path: 'today',
                    ...lazyContent(async () => ({
                      Component: (await import('../features/today/Today')).Today,
                    })),
                  },
                  moduleRoute('tasks', async () => ({
                    Component: (await import('../features/tasks/Tasks')).Tasks,
                  })),
                  moduleRoute('calendar', async () => ({
                    Component: (await import('../features/calendar/Calendar')).Calendar,
                  })),
                  moduleRoute('groceries', async () => ({
                    Component: (await import('../features/groceries/Groceries')).Groceries,
                  })),
                  moduleRoute('self-care', async () => ({
                    Component: (await import('../features/self-care/SelfCare')).SelfCare,
                  })),
                  moduleRoute('fitness', async () => ({
                    Component: (await import('../features/fitness/Fitness')).Fitness,
                  })),
                  moduleRoute('notebook', async () => ({
                    Component: (await import('../features/notebook/Notebook')).Notebook,
                  })),
                  moduleRoute('money', async () => ({
                    Component: (await import('../features/money/Money')).Money,
                  })),
                  moduleRoute('rules', async () => ({
                    Component: (await import('../features/rules/Rules')).Rules,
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
                        path: 'tour',
                        ...lazyContent(async () => ({
                          Component: (await import('../features/workspace/workspace-tour'))
                            .WorkspaceTourPage,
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
                        path: 'notifications',
                        ...lazyContent(async () => ({
                          Component: (
                            await import('../features/notifications/notification-settings')
                          ).NotificationSettings,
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
