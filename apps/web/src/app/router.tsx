import { createBrowserRouter, Navigate } from 'react-router'
import type { RouteObject } from 'react-router'
import type { ComponentType } from 'react'
import { LoginPage, RegisterPage } from '../features/auth/auth-page'
import type { ModuleId } from '../features/workspace/workspace-api'
import { NotFound, RouteFailure } from './feedback'
import { RulesAlias } from '../features/rules/rules-alias'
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
        element: <PublicLayout showBrand={false} />,
        children: [
          {
            Component: GuestGate,
            children: [
              { path: 'login', Component: LoginPage },
              { path: 'register', Component: RegisterPage },
            ],
          },
        ],
      },
      {
        Component: PublicLayout,
        children: [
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
                  {
                    ...lazyContent(async () => ({
                      Component: (await import('../features/plan/plan-layout')).PlanLayout,
                    })),
                    children: [
                      {
                        path: 'plan',
                        ...lazyContent(async () => ({
                          Component: (await import('../features/plan/plan-page')).PlanPage,
                        })),
                      },
                      {
                        path: 'plan/routines',
                        ...lazyContent(async () => ({
                          Component: (await import('../features/plan/plan-page')).PlanRoutines,
                        })),
                      },
                      {
                        path: 'plan/deadlines',
                        ...lazyContent(async () => ({
                          Component: (await import('../features/plan/plan-page')).PlanDeadlines,
                        })),
                      },
                      moduleRoute('tasks', async () => ({
                        Component: (await import('../features/tasks/Tasks')).Tasks,
                      })),
                      moduleRoute('calendar', async () => ({
                        Component: (await import('../features/calendar/Calendar')).Calendar,
                      })),
                    ],
                  },

                  {
                    path: 'today',
                    ...lazyContent(async () => ({
                      Component: (await import('../features/today/Today')).Today,
                    })),
                  },
                  {
                    ...lazyContent(async () => ({
                      Component: (await import('../features/life/life-layout')).LifeLayout,
                    })),
                    children: [
                      {
                        path: 'my-life',
                        ...lazyContent(async () => ({
                          Component: (await import('../features/life/my-life')).MyLife,
                        })),
                      },
                      {
                        path: 'my-life/wellbeing',
                        ...lazyContent(async () => ({
                          Component: (await import('../features/life/wellbeing-page'))
                            .WellbeingPage,
                        })),
                      },
                      {
                        path: 'my-life/wellbeing/records',
                        ...lazyContent(async () => ({
                          Component: (await import('../features/life/life-records')).LifeRecords,
                        })),
                      },
                      {
                        path: 'my-life/home',
                        ...lazyContent(async () => ({
                          Component: (await import('../features/life/home-page')).HomePage,
                        })),
                      },
                      {
                        path: 'my-life/finances',
                        ...lazyContent(async () => ({
                          Component: (await import('../features/life/life-layout')).FinancesAlias,
                        })),
                      },
                      {
                        path: 'my-life/home/upkeep',
                        ...lazyContent(async () => ({
                          Component: (await import('../features/life/home-upkeep')).HomeUpkeep,
                        })),
                      },
                      moduleRoute('groceries', async () => ({
                        Component: (await import('../features/groceries/Groceries')).Groceries,
                      })),
                      moduleRoute('self-care', async () => ({
                        Component: (await import('../features/self-care/SelfCare')).SelfCare,
                      })),
                      moduleRoute('fitness', async () => ({
                        Component: (await import('../features/fitness/Fitness')).Fitness,
                      })),
                      moduleRoute('money', async () => ({
                        Component: (await import('../features/money/Money')).Money,
                      })),
                    ],
                  },
                  moduleRoute('notebook', async () => ({
                    Component: (await import('../features/notebook/Notebook')).Notebook,
                  })),
                  { path: 'rules', Component: RulesAlias },
                  {
                    path: 'settings',
                    ...lazyContent(async () => ({
                      Component: (await import('../features/settings/settings-layout'))
                        .SettingsLayout,
                    })),
                    children: [
                      { index: true, element: <Navigate to="profile" replace /> },
                      {
                        path: 'workspace',
                        element: <Navigate to="/settings/profile#capabilities" replace />,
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
                        element: <Navigate to="/settings/profile#regional" replace />,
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
