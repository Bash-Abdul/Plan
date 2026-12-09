import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const password = 'Stage3a-test-password-123'
const legacy = '{"entries":[{"id":"legacy-only","title":"Unimported local planner"}]}'

async function register(page: Page, name: string, email: string): Promise<void> {
  await page.getByLabel('Name', { exact: true }).fill(name)
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { name: 'Make Dayfold yours' })).toBeVisible()
}

test('persists workspace settings across sessions and isolates account switches', async ({
  page,
  browser,
  baseURL,
}) => {
  const email = `dayfold-${randomUUID()}@example.com`
  const secondEmail = `dayfold-${randomUUID()}@example.com`

  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/tasks')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('navigation', { name: 'Planner sections' })).toHaveCount(0)
  // Seed an existing browser payload before the account exists.
  await page.evaluate((value) => localStorage.setItem('dayfold-planner-v2', value), legacy)
  await page.getByRole('link', { name: 'Create an account' }).click()
  await register(page, 'First account', email)
  const cookies = await page.context().cookies()
  expect(cookies.find((cookie) => cookie.name.endsWith('.session_token'))?.httpOnly).toBe(true)
  await page.getByLabel('Tasks', { exact: true }).uncheck()
  await page.getByText('Customize names and order', { exact: true }).click()
  await page.getByLabel('Calendar display name', { exact: true }).fill('Agenda')
  await page.getByRole('button', { name: 'Move Groceries up' }).click()
  await page.getByRole('button', { name: /^Continue with/ }).click()
  await expect(page).toHaveURL(/\/tasks$/)
  await expect(page.getByRole('heading', { name: 'Tasks is disabled' })).toBeVisible()
  const nav = page.getByRole('navigation', { name: 'Planner sections' })
  await expect(nav.getByRole('link')).toHaveText([
    'Today',
    'Groceries',
    'Agenda',
    'Self-care',
    'Fitness',
    'Notebook',
    'Money',
    'Rules',
  ])

  await nav.getByRole('link', { name: 'Today' }).click()
  await expect(page.getByText('Read-only preview.')).toBeVisible()
  await expect(page.getByRole('button', { name: '+ Add task', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

  const reminders = page.getByRole('button', { name: 'Open reminders' })
  await reminders.click()
  await expect(page.getByRole('dialog', { name: 'Reminders' })).toContainText(
    'Planner reminders will appear here once they’re connected.',
  )
  await page.keyboard.press('Escape')
  await expect(reminders).toBeFocused()
  await page.getByRole('button', { name: 'Search planner' }).click()
  const search = page.getByRole('dialog', { name: 'Search planner' })
  await search.getByRole('searchbox').fill('tasks')
  await expect(search.getByRole('status')).toHaveText('No matching sections.')
  await search.getByRole('searchbox').fill('calendar')
  await search.getByRole('link', { name: 'Agenda' }).click()
  await expect(search).toHaveCount(0)
  await expect(page).toHaveURL(/\/calendar$/)
  await page.goBack()
  await expect(page).toHaveURL(/\/today$/)
  await page.goForward()
  await expect(page.getByRole('heading', { name: 'Calendar', exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('link', { name: 'Preferences', exact: true }).click()
  await expect(page).toHaveURL(/\/settings\/preferences$/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Preferences', exact: true })).toBeVisible()
  await page.getByLabel('Timezone').fill('Invalid/Timezone')
  await page.getByRole('button', { name: 'Save preferences' }).click()
  await expect(page.getByRole('alert')).toContainText('Some details are invalid')
  await expect(page.getByLabel('Timezone')).toHaveValue('Invalid/Timezone')
  await page.getByLabel('Timezone').fill('Europe/London')
  await page.getByLabel('Theme').selectOption('dark')

  let requests = 0
  let release: () => void = () => undefined
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/users/me/preferences', async (route) => {
    if (route.request().method() !== 'PATCH') return route.continue()
    requests += 1
    await pending
    await route.continue()
  })
  await page.getByRole('button', { name: 'Save preferences' }).click()
  await expect(page.getByRole('button', { name: 'Saving…' })).toBeDisabled()
  await page.locator('form').evaluate((form: HTMLFormElement) => form.requestSubmit())
  release()
  await expect(page.getByText('Preferences saved.')).toBeVisible()
  expect(requests).toBe(1)
  await page.unroute('**/users/me/preferences')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  const fresh = await browser.newContext({ baseURL })
  try {
    const other = await fresh.newPage()
    await other.goto('/settings/preferences')
    await other.getByLabel('Email', { exact: true }).fill(email)
    await other.getByLabel('Password', { exact: true }).fill(password)
    await other.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(other.getByLabel('Timezone')).toHaveValue('Europe/London')
    await expect(other.getByLabel('Theme')).toHaveValue('dark')
    await expect(other.getByRole('link', { name: 'Agenda', exact: true })).toHaveAttribute(
      'href',
      '/calendar',
    )
    await other.goto('/onboarding')
    await expect(other).toHaveURL(/\/today$/)

    // Saving invalidates the workspace query while the last complete data remains visible.
    await other.goto('/settings/workspace')
    await expect(other.getByRole('heading', { name: 'Your modules' })).toBeVisible()
    await other.route('**/users/me/modules', (route) => {
      return route.request().method() === 'GET' ? route.abort() : route.continue()
    })
    await other.getByLabel('Tasks', { exact: true }).check()
    await other.getByRole('button', { name: 'Save workspace' }).click()
    await expect(other.getByRole('alert')).toContainText('could not reach the server')
    await expect(other.getByRole('heading', { name: 'Your modules' })).toBeVisible()
    await expect(other.getByRole('link', { name: 'Tasks', exact: true })).toBeVisible()
    await other.unroute('**/users/me/modules')
    await other.getByRole('button', { name: 'Try again' }).click()
    await expect(other.getByRole('alert')).toHaveCount(0)
  } finally {
    await fresh.close()
  }

  await page.getByRole('link', { name: 'Profile', exact: true }).click()
  await expect(page.getByText(email, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.getByRole('link', { name: 'Create an account' }).click()
  await register(page, 'Second account', secondEmail)
  await page.getByRole('button', { name: /^Continue with/ }).click()
  await expect(page.getByRole('link', { name: 'Calendar', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Agenda', exact: true })).toHaveCount(0)
  await page.goto('/settings/preferences')
  await expect(page.getByLabel('Timezone')).toHaveValue('UTC')
  await expect(page.getByLabel('Theme')).toHaveValue('system')
  await expect(page.getByText(email, { exact: true })).toHaveCount(0)

  await page.route(/\/assets\/Money-[^/]+\.js$/, (route) => route.abort())
  await page.getByRole('link', { name: 'Money', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'This page could not open' })).toBeVisible()
  await page.unroute(/\/assets\/Money-[^/]+\.js$/)
  await page.getByRole('button', { name: 'Reload page' }).click()
  await expect(page.getByRole('heading', { name: 'Money', exact: true })).toBeVisible()

  await page.route(/\/assets\/Rules-[^/]+\.js$/, (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: 'export function Rules() { throw new Error("private render failure") }',
    }),
  )
  await page.getByRole('link', { name: 'Rules', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'This page could not open' })).toBeVisible()
  await expect(page.getByText('private render failure')).toHaveCount(0)
  await page.unroute(/\/assets\/Rules-[^/]+\.js$/)

  await page.goto('/settings/workspace')
  await expect(page.getByRole('heading', { name: 'Your modules' })).toBeVisible()
  for (const width of [1280, 768, 390]) {
    await page.setViewportSize({ width, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    )
  }
  const cardContrast = await page.evaluate(() => {
    const styles = getComputedStyle(document.documentElement)
    function luminance(token: string): number {
      const channels = [1, 3, 5].map((index) => parseInt(token.slice(index, index + 2), 16) / 255)
      const [r, g, b] = channels.map((c) =>
        c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
      )
      return r * 0.2126 + g * 0.7152 + b * 0.0722
    }
    const foreground = luminance(styles.getPropertyValue('--ink').trim())
    const background = luminance(styles.getPropertyValue('--card').trim())
    return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05)
  })
  expect(cardContrast).toBeGreaterThan(4.5)
  await page.keyboard.press('Tab')
  const tag = await page.evaluate(() => document.activeElement?.tagName)
  expect(['A', 'BUTTON', 'INPUT', 'SELECT']).toContain(tag)

  const storage = await page.evaluate(async () => ({
    local: Object.entries(localStorage),
    session: Object.entries(sessionStorage),
    databases: await indexedDB.databases(),
  }))
  expect(storage).toEqual({ local: [['dayfold-planner-v2', legacy]], session: [], databases: [] })

  await page.route('**/users/me/preferences', (route) =>
    route.fulfill({
      status: 404,
      headers: {
        'Access-Control-Allow-Origin': baseURL ?? '',
        'Access-Control-Allow-Credentials': 'true',
      },
      json: { message: 'Upstream diagnostic that must not be displayed' },
    }),
  )
  await page.goto('/settings/preferences')
  await expect(page.getByRole('alert')).toContainText('This information could not be found')
  await expect(page.getByText('Upstream diagnostic that must not be displayed')).toHaveCount(0)
  await page.unroute('**/users/me/preferences')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByLabel('Timezone')).toHaveValue('UTC')
  await page.context().clearCookies()
  await page.getByRole('button', { name: 'Save preferences' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('navigation', { name: 'Planner sections' })).toHaveCount(0)
})

test('offers network recovery and a dedicated not-found state', async ({ page }) => {
  let release: () => void = () => undefined
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/users/me', async (route) => {
    await pending
    await route.abort()
  })
  await page.goto('/login')
  await expect(page.getByText('Restoring your session…')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toHaveCount(0)
  release()
  await expect(page.getByRole('alert')).toContainText('could not reach the server')
  await page.unroute('**/users/me')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in to Dayfold' })).toBeVisible()
  await page.goto('/not-a-route')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
})
