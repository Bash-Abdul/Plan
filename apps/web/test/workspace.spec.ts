import { createECDH, randomBytes, randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

const password = 'Stage3a-test-password-123'
const legacy = '{"entries":[{"id":"legacy-only","title":"Unimported local planner"}]}'

async function register(page: Page, name: string, email: string): Promise<void> {
  await page.getByLabel('Name', { exact: true }).fill(name)
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { name: 'Make Dayfold yours' })).toBeVisible()
}

async function expectPersistedRecord(page: Page, record: Locator): Promise<void> {
  const throttle = page.getByRole('alert').filter({ hasText: 'Too many requests' })
  await expect(record.or(throttle).first()).toBeVisible()
  if (await throttle.isVisible()) {
    const retryAfter = Number((await throttle.innerText()).match(/Try again in (\d+)/)?.[1])
    expect(retryAfter).toBeGreaterThan(0)
    expect(retryAfter).toBeLessThanOrEqual(60)
    // A fast end-to-end run can fill the same account's request window.
    await new Promise<void>((resolve) => setTimeout(resolve, retryAfter * 1000))
    await page.getByRole('button', { name: 'Try again', exact: true }).click()
  }
  await expect(record).toBeVisible()
}

const primaryNav = (page: Page) => page.getByRole('navigation', { name: 'Planner sections' })

async function openModule(page: Page, name: string): Promise<void> {
  if (name === 'Money') {
    await page.goto('/my-life/finances')
    await expect(page).toHaveURL(/\/money$/)
    return
  }
  if (name === 'Rules') {
    await page.goto('/rules')
    await expect(page).toHaveURL(/\/plan\/routines\?section=rules/)
    return
  }
  if (name === 'Notes') {
    await primaryNav(page).getByRole('link', { name, exact: true }).click()
    return
  }
  const inPlan = ['Calendar', 'Agenda', 'Tasks'].includes(name)
  const linkName = name === 'Groceries' ? 'Shopping lists' : name
  const contextual = page
    .getByRole('navigation', { name: inPlan ? 'Plan sections' : /^(Home|Wellbeing) sections$/ })
    .getByRole('link', { name: linkName, exact: true })
  if (await contextual.isVisible()) {
    await contextual.click()
    return
  }
  await primaryNav(page)
    .getByRole('link', { name: inPlan ? 'Plan' : 'My Life', exact: true })
    .click()
  if (inPlan) await contextual.click()
  else await page.getByRole('main').getByRole('link', { name, exact: true }).click()
}

async function openSettings(page: Page): Promise<void> {
  await page.getByLabel('Account menu', { exact: true }).click()
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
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
  await page.getByRole('link', { name: 'Sign up', exact: true }).click()
  await register(page, 'First account', email)
  const cookies = await page.context().cookies()
  expect(cookies.find((cookie) => cookie.name.endsWith('.session_token'))?.httpOnly).toBe(true)
  await page.getByLabel('Groceries', { exact: true }).uncheck()
  await page.getByLabel('Fitness', { exact: true }).uncheck()
  await page.getByLabel('Notebook', { exact: true }).uncheck()
  await page.getByLabel('Money', { exact: true }).uncheck()
  await page.getByLabel('Tasks', { exact: true }).uncheck()
  await page.getByText('Customize names and order', { exact: true }).click()
  await page.getByLabel('Calendar display name', { exact: true }).fill('Agenda')
  await page.getByRole('button', { name: 'Move Self-care up' }).click()
  await page.getByRole('button', { name: 'Move Self-care up' }).click()
  const setup = page.waitForResponse(
    (response) =>
      response.url().endsWith('/users/me/modules') && response.request().method() === 'PUT',
  )
  await page.getByRole('button', { name: 'Continue with 3 modules' }).click()
  expect((await (await setup).json()).modules).toEqual([
    { moduleId: 'tasks', enabled: false, displayLabel: null },
    { moduleId: 'self-care', enabled: true, displayLabel: null },
    { moduleId: 'calendar', enabled: true, displayLabel: 'Agenda' },
    { moduleId: 'groceries', enabled: false, displayLabel: null },
    { moduleId: 'fitness', enabled: false, displayLabel: null },
    { moduleId: 'notebook', enabled: false, displayLabel: null },
    { moduleId: 'money', enabled: false, displayLabel: null },
    { moduleId: 'rules', enabled: true, displayLabel: null },
  ])
  const tour = page.getByRole('region', { name: 'Dayfold workspace tour' })
  const mascot = tour.locator('.tour-mascot')
  const start = tour.getByRole('heading', { name: 'Start with Today' })
  await expect(start).toBeFocused()
  await expect(tour.getByText('Stop 1 of 4')).toBeVisible()
  await expect(mascot).toHaveAttribute('data-pose', 'wave')
  await expect(mascot).toHaveCSS('animation-name', 'tour-wave')
  const spriteWidth = await mascot.evaluate(async (element) => {
    const background = getComputedStyle(element).backgroundImage
    const sprite = new Image()
    sprite.src = background.slice(5, -2)
    await sprite.decode()
    return sprite.naturalWidth
  })
  expect(spriteWidth).toBeGreaterThan(0)
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.setViewportSize({ width: 1280, height: 800 })
  await tour.getByRole('button', { name: 'Next' }).click()
  await expect(tour.getByRole('heading', { name: 'Make time for yourself' })).toBeFocused()
  await expect(mascot).toHaveAttribute('data-pose', 'point')
  await expect(mascot).toHaveCSS('animation-name', 'tour-point, tour-blink')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(mascot).toHaveCSS('animation-name', 'none')
  await tour.getByRole('button', { name: 'Back' }).click()
  await expect(start).toBeFocused()
  await tour.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByLabel('Tasks', { exact: true })).not.toBeChecked()
  await page.getByRole('button', { name: 'Continue with 3 modules' }).click()
  await tour.getByRole('button', { name: 'Next' }).click()
  await tour.getByRole('button', { name: 'Next' }).click()
  await expect(tour.getByText('Agenda', { exact: true })).toBeVisible()
  await expect(tour.getByRole('heading', { name: 'See where your time goes' })).toBeFocused()
  await tour.getByRole('button', { name: 'Next' }).click()
  await expect(tour.getByRole('heading', { name: 'Keep a promise to yourself' })).toBeFocused()
  await expect(mascot).toHaveAttribute('data-pose', 'smile')
  await expect(mascot).toHaveCSS('animation-name', 'none')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.route('**/users/me/onboarding', (route) => route.abort())
  await tour.getByRole('button', { name: 'Finish tour' }).click()
  await expect(page.getByRole('alert')).toContainText('could not reach the server')
  await page.unroute('**/users/me/onboarding')
  await tour.getByRole('button', { name: 'Finish tour' }).click()
  await expect(page).toHaveURL(/\/tasks$/)
  await expect(page.getByRole('heading', { name: 'Tasks is disabled' })).toBeVisible()
  const nav = page.getByRole('navigation', { name: 'Planner sections' })
  await expect(nav.locator('.workspace-nav-primary')).toHaveText(['Today', 'Plan', 'My Life'])
  await expect(nav.getByRole('link', { name: 'Plan' })).toHaveAttribute('aria-current', 'location')
  await expect(
    page.getByRole('navigation', { name: 'Plan sections' }).getByRole('link'),
  ).toHaveText(['Week', 'Agenda', 'Routines & habits', 'Deadlines'])

  await nav.getByRole('link', { name: 'Today' }).click()
  await expect(page.getByRole('heading', { name: 'Daily progress' })).toBeVisible()
  await expect(
    page.locator('.today-responsibilities').getByRole('button', { name: 'Add task', exact: true }),
  ).toHaveCount(0)
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

  const reminders = page.getByRole('button', { name: 'Open notifications' })
  await reminders.click()
  await expect(page.getByRole('dialog', { name: 'Notifications' })).toContainText(
    'You’re all caught up.',
  )
  await page.keyboard.press('Escape')
  await expect(reminders).toBeFocused()
  await page.getByRole('button', { name: 'Search planner' }).click()
  const search = page.getByRole('dialog', { name: 'Search planner' })
  await search.getByRole('searchbox').fill('tasks')
  await expect(search.getByRole('status')).toHaveText('No matching sections.')
  await search.getByRole('searchbox').fill('groceries')
  await expect(search.getByRole('status')).toHaveText('No matching sections.')
  await search.getByRole('searchbox').fill('calendar')
  await search.getByRole('link', { name: 'Agenda' }).click()
  await expect(search).toHaveCount(0)
  await expect(page).toHaveURL(/\/calendar$/)
  await page.goBack()
  await expect(page).toHaveURL(/\/today$/)
  await page.goForward()
  await expect(page.getByRole('heading', { name: 'Calendar', exact: true })).toBeVisible()

  const accountMenu = page.getByLabel('Account menu', { exact: true })
  await accountMenu.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.account-menu').getByRole('link', { name: 'Profile' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(accountMenu).toBeFocused()
  await expect(page.locator('.account-menu')).toBeHidden()
  await openSettings(page)
  await page.goto('/settings/preferences')
  await expect(page).toHaveURL(/\/settings\/profile#regional$/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Planner defaults', exact: true })).toBeVisible()
  await page.getByRole('radio', { name: 'Slate' }).check()
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'slate')
  await nav.getByRole('link', { name: 'My Life' }).click()
  await expect(page.getByRole('heading', { name: 'Wellbeing' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'slate')
  await page.goBack()
  await page.reload()
  await expect(page.getByRole('radio', { name: 'Olive' })).toBeChecked()
  await page.getByLabel('Time zone').fill('Invalid/Timezone')
  await page.getByRole('button', { name: 'Save preferences' }).click()
  await expect(page.getByRole('alert')).toContainText('Some details are invalid')
  await expect(page.getByLabel('Time zone')).toHaveValue('Invalid/Timezone')
  await page.getByLabel('Time zone').fill('Europe/London')
  await page.getByRole('button', { name: 'Dark', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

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
    await expect(other.getByLabel('Time zone')).toHaveValue('Europe/London')
    await expect(other.getByRole('button', { name: 'Dark', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await primaryNav(other).getByRole('link', { name: 'Plan' }).click()
    await expect(other).toHaveURL(/\/plan$/)
    await expect(other.getByRole('link', { name: 'Agenda', exact: true })).toHaveAttribute(
      'href',
      '/calendar',
    )
    await other.goto('/onboarding')
    await expect(other).toHaveURL(/\/today$/)

    // Saving invalidates the workspace query while the last complete data remains visible.
    await other.goto('/settings/workspace#capabilities')
    await expect(other.getByRole('heading', { name: 'Your modules' })).toBeVisible()
    await other.route('**/users/me/modules', (route) => {
      return route.request().method() === 'GET' ? route.abort() : route.continue()
    })
    await other.getByLabel('Tasks', { exact: true }).check()
    await other.getByRole('button', { name: 'Save workspace' }).click()
    await expect(other.getByRole('alert')).toContainText('could not reach the server')
    await expect(other.getByRole('heading', { name: 'Your modules' })).toBeVisible()
    await expect(other.getByRole('checkbox', { name: 'Tasks', exact: true })).toBeChecked()
    await other.unroute('**/users/me/modules')
    await other.getByRole('button', { name: 'Try again' }).click()
    await expect(other.getByRole('alert')).toHaveCount(0)
  } finally {
    await fresh.close()
  }

  await page.getByRole('link', { name: 'Profile', exact: true }).click()
  await expect(page.getByText(email, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Resend verification email' }).click()
  await expect(page.getByText('Verification email requested', { exact: true })).toBeVisible()
  await expect(page.getByText('Check your inbox and spam folder', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.getByRole('link', { name: 'Sign up', exact: true }).click()
  await register(page, 'Second account', secondEmail)
  await page.getByRole('button', { name: /^Continue with/ }).click()
  await page.getByRole('button', { name: 'Skip tour' }).click()
  await expect(nav.getByRole('link')).toHaveText(['Today', 'Plan', 'My Life', 'Notes'])
  await expect(page.getByRole('link', { name: 'Agenda', exact: true })).toHaveCount(0)
  await page.goto('/settings/preferences')
  await expect(page.getByLabel('Time zone')).toHaveValue('UTC')
  await expect(page.getByRole('button', { name: 'System', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByText(email, { exact: true })).toHaveCount(0)

  await page.goto('/money')
  await expect(page.getByRole('heading', { name: 'Finances', exact: true })).toBeVisible()
  await expect(
    page
      .getByRole('navigation', { name: 'Finances sections' })
      .getByRole('link', { name: 'Overview', exact: true }),
  ).toBeVisible()

  await page.route(/\/assets\/Tasks-[^/]+\.js$/, (route) => route.abort())
  await openModule(page, 'Tasks')
  await expect(page.getByRole('heading', { name: 'This page could not open' })).toBeVisible()
  await page.unroute(/\/assets\/Tasks-[^/]+\.js$/)
  await page.getByRole('button', { name: 'Reload page' }).click()
  await expect(page.getByRole('heading', { name: 'Tasks', exact: true })).toBeVisible()

  await page.route(/\/assets\/Rules-[^/]+\.js$/, (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: 'export function RuleWorkspace() { throw new Error("private render failure") }',
    }),
  )
  await openModule(page, 'Rules')
  await expect(page.getByRole('heading', { name: 'This page could not open' })).toBeVisible()
  await expect(page.getByText('private render failure')).toHaveCount(0)
  await page.unroute(/\/assets\/Rules-[^/]+\.js$/)

  await page.goto('/settings/workspace#capabilities')
  await expect(page.getByRole('heading', { name: 'Your modules' })).toBeVisible()
  await expect(page.getByRole('checkbox')).toHaveCount(8)
  await page.getByRole('link', { name: 'Take the tour' }).click()
  await expect(page.getByRole('heading', { name: 'Start with Today' })).toBeFocused()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByRole('heading', { name: 'Give your to-dos a home' })).toBeFocused()
  await page.getByRole('button', { name: 'Skip tour' }).click()
  await expect(page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible()

  for (const width of [1280, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    )
    const rows = await nav
      .getByRole('link')
      .evaluateAll((links) => links.map((link) => link.getBoundingClientRect().top))
    expect(new Set(rows).size).toBe(1)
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
  expect(['A', 'BUTTON', 'INPUT', 'SELECT', 'SUMMARY']).toContain(tag)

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
  await expect(page.getByLabel('Time zone')).toHaveValue('UTC')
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
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible()
  await page.goto('/not-a-route')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  await page.goto('/login')
  await page.getByRole('link', { name: 'Forgot password?' }).click()
  await page.getByLabel('Email', { exact: true }).fill('unknown@example.invalid')
  await page.getByRole('button', { name: 'Send reset link' }).click()
  await expect(page.getByText('check your inbox for a reset link', { exact: false })).toBeVisible()
})

test('persists planner edits and keeps Calendar, routines and Today in sync', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(130_000)
  const email = `dayfold-${randomUUID()}@example.com`
  await page.goto('/register')
  await register(page, 'Planner workflow', email)
  await page.getByRole('button', { name: /^Continue with/ }).click()
  await page.getByRole('button', { name: 'Skip tour' }).click()
  await openModule(page, 'Tasks')
  await page.getByRole('button', { name: 'Open task editor', exact: true }).click()
  const add = page.getByRole('dialog', { name: 'Add task' })
  await expect(add.getByLabel('Notes', { exact: true })).toBeVisible()
  await expect(add.getByRole('combobox', { name: 'Repeat', exact: true })).toBeVisible()
  await expect(add.getByRole('button', { name: 'Medium', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await add.getByLabel('Name', { exact: true }).fill('Choose a weekend walk')
  await expect(add.getByLabel('Category', { exact: true })).toHaveCount(0)
  await add.getByRole('button', { name: 'Add task', exact: true }).click()
  const check = page.getByRole('button', { name: 'Choose a weekend walk', exact: true })
  await expect(check).toHaveAttribute('aria-pressed', 'false')
  await check.click()
  await expect(check).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(check).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Edit Choose a weekend walk', exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'Edit task' })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(edit.getByRole('heading', { name: 'Reminders', exact: true })).toBeVisible()
  await edit.getByRole('button', { name: 'Add reminder' }).click()
  expect(await edit.evaluate((dialog) => dialog.scrollWidth <= dialog.clientWidth)).toBe(true)
  await edit.getByRole('radio', { name: 'Before activity' }).check()
  await edit.getByLabel('Minutes before').fill('30')
  await edit.getByRole('button', { name: 'Save reminder' }).click()
  await expect(edit.getByText('30 min before')).toBeVisible()
  await edit.getByLabel('New checklist item').fill('Check the weather')
  await edit.getByRole('button', { name: 'Add item' }).click()
  await expect(edit.getByRole('button', { name: 'Check the weather', exact: true })).toBeVisible()
  await edit.getByLabel('Name', { exact: true }).fill('Plan a weekend walk')
  await edit.getByRole('button', { name: 'Save task' }).click()
  await page.setViewportSize({ width: 1280, height: 800 })
  await openModule(page, 'Calendar')
  await page.locator('.calendar-cell .cell-head .active').click()
  await expect(page).toHaveURL(/view=day/)
  const agenda = page.locator('.calendar-agenda')
  await expect(agenda.getByRole('link', { name: 'Plan a weekend walk', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Add event', exact: true }).click()
  const addEvent = page.getByRole('dialog', { name: 'Add event' })
  await addEvent.getByLabel('Name', { exact: true }).fill('Meet at the park')
  await addEvent.getByRole('button', { name: 'Add event', exact: true }).click()
  await page.getByRole('button', { name: 'Meet at the park', exact: true }).click()
  const event = page.getByRole('dialog', { name: 'Edit event' })
  await event.getByLabel('Name', { exact: true }).fill('Meet at the station')
  await event.getByLabel('All day').uncheck()
  await event.getByRole('button', { name: 'Save event', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Day', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: 'Meet at the station', exact: true }).click()
  await event.getByRole('button', { name: 'Delete event', exact: true }).click()
  await event.getByRole('button', { name: 'Confirm deletion', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Meet at the station', exact: true })).toHaveCount(
    0,
  )
  await page.getByRole('link', { name: 'Plan a weekend walk', exact: true }).click()
  await page.getByRole('button', { name: 'Edit Plan a weekend walk', exact: true }).click()
  await edit.getByRole('button', { name: 'Delete task' }).click()
  await edit.getByRole('button', { name: 'Confirm deletion' }).click()
  await expect(
    page.getByRole('button', { name: 'Edit Plan a weekend walk', exact: true }),
  ).toHaveCount(0)
  await openModule(page, 'Self-care')
  await page.getByRole('button', { name: 'Add routine or habit', exact: true }).click()
  await page
    .getByRole('dialog', { name: 'Add a routine or habit' })
    .getByRole('button', { name: /Repeatable checklist/ })
    .click()
  const routine = page.getByRole('dialog', { name: 'Add routine' })
  await routine.getByLabel('Name', { exact: true }).fill('Morning reset')
  await routine.getByLabel('Time', { exact: true }).fill('07:30')
  await expect(routine.getByLabel('Category', { exact: true })).toHaveCount(0)
  await expect(routine.getByLabel('Repeat until', { exact: true })).toHaveCount(0)
  await routine.getByLabel('Step 1', { exact: true }).fill('Open the blinds')
  await routine
    .getByLabel('Instructions for step 1', { exact: true })
    .fill('Let the morning light in')
  await routine.getByRole('button', { name: 'Add step', exact: true }).click()
  await routine.getByLabel('Step 2', { exact: true }).fill('Stretch')
  await routine.getByRole('button', { name: 'Add routine', exact: true }).click()
  const routineCard = page.locator('.routine-occurrence-card').filter({ hasText: 'Morning reset' })
  await expect(routineCard.getByRole('heading', { name: 'Morning reset' })).toBeVisible()
  await expect(routineCard.getByText('Morning', { exact: true })).toBeVisible()
  await expect(routineCard.getByRole('button', { name: 'Skip Morning reset' })).toHaveCount(0)
  await expect(routineCard.getByText('0/2 steps', { exact: true })).toBeVisible()
  const step = page.getByRole('button', { name: 'Complete Open the blinds', exact: true })
  await step.click()
  await expect(step).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(step).toHaveAttribute('aria-pressed', 'true')
  await expect(routineCard.getByText('1/2 steps', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Edit Morning reset' }).click()
  const editRoutine = page.getByRole('dialog', { name: 'Edit routine' })
  await editRoutine.getByRole('button', { name: 'Move step 2 up' }).click()
  await editRoutine.getByRole('button', { name: 'Save routine' }).click()
  await expect(step).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('navigation').getByRole('link', { name: 'Today', exact: true }).click()
  const careSummary = page.locator('.today-habits')
  await expect(careSummary.getByText('Morning reset', { exact: true })).toHaveCount(0)
  const scheduleRoutine = page.locator('.today-routine').filter({ hasText: 'Morning reset' })
  await expect(scheduleRoutine.getByText('1/2 steps', { exact: true })).toBeVisible()
  await expect(scheduleRoutine.getByText('Open the blinds', { exact: true })).toBeHidden()
  await scheduleRoutine.locator('summary').click()
  await expect(
    scheduleRoutine.getByRole('button', { name: 'Complete Open the blinds', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(scheduleRoutine.getByText('Let the morning light in', { exact: true })).toBeVisible()
  await scheduleRoutine.getByRole('button', { name: 'Complete Stretch', exact: true }).click()
  await expect(scheduleRoutine.getByText('2/2 steps', { exact: true })).toBeVisible()
  await expect(page.locator('.today-progress').getByText('1 of 1', { exact: true })).toBeVisible()
  await page
    .locator('.today-responsibilities')
    .getByRole('button', { name: 'Add task', exact: true })
    .click()
  await add.getByLabel('Name', { exact: true }).fill('From Today')
  await add.getByRole('button', { name: 'Add task', exact: true }).click()
  await expect(page.locator('.today-progress').getByText('1 of 2', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Complete scheduled From Today', exact: true }).click()
  await expect(page.locator('.today-progress').getByText('2 of 2', { exact: true })).toBeVisible()
  await expect(
    page.locator('.today-schedule-row .today-item-copy strong').filter({ hasText: /^From Today$/ }),
  ).toHaveCSS('text-decoration-line', 'line-through')
  await page.reload()
  await expect(page.locator('.today-progress').getByText('2 of 2', { exact: true })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await openSettings(page)
  await page.locator('.settings-capabilities summary').click()
  await page.getByLabel('Self-care', { exact: true }).uncheck()
  await page.getByRole('button', { name: 'Save workspace' }).click()
  await expect(page.getByText('Workspace saved.')).toBeVisible()
  await page.getByRole('navigation').getByRole('link', { name: 'Today', exact: true }).click()
  await expect(page.locator('.today-progress').getByText('1 of 1', { exact: true })).toBeVisible()
  await expect(page.getByText('Morning reset')).toHaveCount(0)
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0])
  const fresh = await browser.newContext({ baseURL })
  try {
    const reopened = await fresh.newPage()
    await reopened.route('**/api/v1/today?*', (route) => route.abort())
    await reopened.goto('/today')
    await reopened.getByLabel('Email', { exact: true }).fill(email)
    await reopened.getByLabel('Password', { exact: true }).fill(password)
    await reopened.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(reopened.getByRole('alert')).toContainText('could not reach the server')
    await reopened.unroute('**/api/v1/today?*')
    await reopened.getByRole('button', { name: 'Try again' }).click()
    await expect(
      reopened.getByRole('button', { name: 'Reopen scheduled From Today', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(reopened.getByText('Morning reset')).toHaveCount(0)
  } finally {
    await fresh.close()
  }
  await page
    .locator('.today-responsibilities')
    .getByRole('button', { name: 'Add task', exact: true })
    .click()
  await add.getByLabel('Name', { exact: true }).fill('Worker delivery check')
  await add.getByLabel('Date', { exact: true }).fill('')
  await add.getByRole('button', { name: 'Add task', exact: true }).click()
  await openModule(page, 'Tasks')
  await page.getByRole('button', { name: 'All', exact: true }).click()
  await page.getByRole('button', { name: 'Edit Worker delivery check', exact: true }).click()
  await edit.getByRole('button', { name: 'Add reminder' }).click()
  await expect(edit.getByRole('radio', { name: 'Specific time' })).toBeChecked()
  await expect(edit.getByLabel('Email reminder')).toBeVisible()
  const dueAt = new Date(Math.ceil((Date.now() + 12_000) / 60_000) * 60_000)
  await edit.getByLabel('Reminder time (UTC)').fill(dueAt.toISOString().slice(0, 16))
  await edit.getByRole('button', { name: 'Save reminder' }).click()
  await expect(edit.getByRole('button', { name: 'Cancel reminder' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect
    .poll(
      async () => {
        await page.reload()
        try {
          await page
            .getByRole('button', { name: /Open notifications, 1 unread/ })
            .waitFor({ timeout: 1200 })
          return true
        } catch {
          return false
        }
      },
      { timeout: 95_000, intervals: [1_000, 3_000, 5_000] },
    )
    .toBe(true)
  await page.getByRole('button', { name: /Open notifications, 1 unread/ }).click()
  const inbox = page.getByRole('dialog', { name: 'Notifications' })
  await inbox.getByRole('link', { name: 'Worker delivery check' }).click()
  await expect(edit.getByLabel('Name', { exact: true })).toHaveValue('Worker delivery check')
  await expect(inbox).toBeHidden()
})

test('persists the Stage 4 domain records after reload', async ({ page, browser, baseURL }) => {
  test.setTimeout(150_000)
  const email = `dayfold-${randomUUID()}@example.com`
  const testPush = process.env.DAYFOLD_BROWSER_PUSH_CAPTURE === '1'
  if (testPush) {
    const key = createECDH('prime256v1')
    await page.addInitScript(
      ({ id, auth, publicKey }) => {
        let subscribed = false
        const details = {
          endpoint: 'https://fcm.googleapis.com/fcm/send/' + id,
          expirationTime: null,
          keys: { auth, p256dh: publicKey },
        }
        const subscription = {
          endpoint: details.endpoint,
          toJSON: () => details,
          async unsubscribe() {
            subscribed = false
            return true
          },
        }
        Object.defineProperty(PushManager.prototype, 'getSubscription', {
          value: async () => (subscribed ? subscription : null),
        })
        Object.defineProperty(PushManager.prototype, 'subscribe', {
          value: async () => {
            subscribed = true
            return subscription
          },
        })
      },
      {
        id: randomUUID(),
        auth: randomBytes(16).toString('base64url'),
        publicKey: key.generateKeys().toString('base64url'),
      },
    )
  }
  await page.goto('/register')
  await register(page, 'Domain workflow', email)
  await page.getByRole('button', { name: /^Continue with/ }).click()
  await page.getByRole('button', { name: 'Skip tour' }).click()
  await openModule(page, 'Groceries')
  await page.getByRole('button', { name: 'Add shopping list' }).click()
  await page
    .getByRole('dialog', { name: 'Add shopping list' })
    .getByLabel('Name')
    .fill('Saturday shop')
  await page.getByRole('button', { name: 'Save shopping list' }).click()
  await page.getByLabel('Grocery item').fill('Rice')
  await page.getByLabel('Quantity', { exact: true }).fill('1.5')
  await page.getByRole('button', { name: 'Add item' }).click()
  await page.getByRole('button', { name: 'Purchase Rice' }).click()
  await expect(page.getByRole('button', { name: 'Purchase Rice' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.reload()
  await expect(page.getByText('1.5', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Saturday shop.*1\/1/ })).toBeVisible()
  await page.getByLabel('Options for Saturday shop', { exact: true }).click()
  await expect(page.getByRole('button', { name: 'Copy list', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')

  await expect(page.getByRole('button', { name: 'Purchase Rice' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await openModule(page, 'Self-care')
  await page.getByRole('button', { name: 'Products', exact: true }).click()
  await page.getByRole('button', { name: 'Add product', exact: true }).click()
  const product = page.getByRole('dialog', { name: 'Add product' })
  await product.getByLabel('Name', { exact: true }).fill('Daily sunscreen')
  await product.getByLabel('In stock', { exact: true }).fill('2')
  await product.getByRole('button', { name: 'Save product' }).click()
  await expect(page.getByText('2 in stock', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Daily sunscreen', { exact: true })).toBeVisible()
  await page.goto('/self-care?view=check-ins')
  await expect(page).toHaveURL(/\/today#trackers$/)
  await page.getByRole('button', { name: 'Good', exact: true }).click()
  await page.getByText('Set amount', { exact: true }).click()
  await page.getByRole('button', { name: 'Set water to 5 glasses', exact: true }).click()
  await page.getByRole('button', { name: 'Energy 3 of 5', exact: true }).click()
  await expect(page.getByText('5 of 8 glasses', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Good', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('button', { name: 'Energy 3 of 5', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByText('5 of 8 glasses', { exact: true })).toBeVisible()
  await openModule(page, 'Fitness')
  await page.getByRole('button', { name: '+ Plan workout', exact: true }).click()
  await page
    .getByRole('dialog', { name: 'Plan workout' })
    .getByLabel('Name', { exact: true })
    .fill('Lunch walk')
  await page.getByRole('dialog', { name: 'Plan workout' }).getByLabel('Time').fill('12:30')
  await page
    .getByRole('dialog', { name: 'Plan workout' })
    .getByRole('button', { name: 'Save', exact: true })
    .click()
  await page.getByRole('button', { name: 'Complete Lunch walk' }).click()
  await expect(page.getByText('Logged', { exact: true })).toBeAttached()
  await openModule(page, 'Calendar')
  const grid = page.locator('.calendar-grid')
  await expect(grid.getByRole('link', { name: 'Lunch walk', exact: true })).toBeVisible()
  await page.getByText('Calendar filters', { exact: true }).click()
  const calendarFitness = page.getByRole('checkbox', { name: 'Fitness', exact: true })
  await calendarFitness.click()
  await expect(calendarFitness).not.toBeChecked()
  await expect(grid.getByRole('link', { name: 'Lunch walk', exact: true })).toHaveCount(0)
  await calendarFitness.click()
  await expect(calendarFitness).toBeChecked()
  await expect(grid.getByRole('link', { name: 'Lunch walk', exact: true })).toBeVisible()
  await page.getByText('Calendar filters', { exact: true }).click()
  await page.getByRole('button', { name: 'Day', exact: true }).click()
  const workoutRow = page.locator('.calendar-agenda-row').filter({ hasText: 'Lunch walk' })
  await expect(workoutRow.getByText(/12:30\s*pm/i)).toBeVisible()
  await expect(workoutRow.getByRole('img', { name: 'Completed' })).toBeVisible()
  await workoutRow.getByRole('link', { name: 'Edit Lunch walk' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit workout' })
  await edit.getByLabel('Name', { exact: true }).fill('Updated workout')
  await edit.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(edit).toBeHidden()
  await expect(page).not.toHaveURL(/record=/)
  await page.reload()
  await expect(page.getByText(/Lunch walk.*min/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Edit Updated workout' })).toBeVisible()

  await page.goto('/calendar?date=2026-12-11&view=day')
  for (const [title, date] of [
    ['Previous day appointment', '2026-12-10'],
    ['Same-day catch-up', '2026-12-11'],
    ['Next-day coffee', '2026-12-12'],
  ]) {
    await page.getByRole('button', { name: 'Add event', exact: true }).click()
    const event = page.getByRole('dialog', { name: 'Add event' })
    await event.getByLabel('Name', { exact: true }).fill(title)
    await event.getByLabel('First day').fill(date)
    await event.getByLabel('Last day').fill(date)
    await event.getByRole('button', { name: 'Add event', exact: true }).click()
    await expect(event).toBeHidden()
  }
  await page.goto('/today?date=2026-12-11')
  const comingUp = page.locator('.today-upcoming')
  await expect(
    page.locator('.today-schedule').getByRole('link', { name: 'Same-day catch-up', exact: true }),
  ).toBeVisible()
  await expect(comingUp.getByRole('link', { name: 'Same-day catch-up' })).toHaveCount(0)
  await expect(comingUp.getByRole('link', { name: 'Next-day coffee' })).toBeVisible()
  const moreCommitments = comingUp.getByText(/^Show \d+ more$/)
  if (await moreCommitments.isVisible()) await moreCommitments.click()
  await expect(comingUp.getByRole('link', { name: 'Christmas Day', exact: true })).toBeVisible()
  await expect(comingUp.getByRole('link', { name: 'Previous day appointment' })).toHaveCount(0)
  await page.goto('/today?date=2026-12-10')
  await expect(
    page
      .locator('.today-schedule')
      .getByRole('link', { name: 'Previous day appointment', exact: true }),
  ).toBeVisible()
  await expect(comingUp.getByRole('link', { name: 'Previous day appointment' })).toHaveCount(0)

  await page.goto('/calendar?date=2026-12-11')
  const highlights = page.locator('.calendar-highlights-list')
  for (const title of [
    'Previous day appointment',
    'Same-day catch-up',
    'Next-day coffee',
    'Christmas Day',
  ]) {
    await expect(highlights.getByRole('link', { name: title, exact: true })).toBeVisible()
  }
  await page.getByRole('combobox', { name: 'Holidays' }).selectOption('off')
  await page.getByRole('navigation').getByRole('link', { name: 'Today', exact: true }).click()
  await expect(page).toHaveURL(/holidays=off/)
  await expect(comingUp.getByRole('link', { name: 'Christmas Day', exact: true })).toHaveCount(0)

  await page.goto('/calendar?date=2027-12-25')
  await page.getByRole('button', { name: 'Christmas Day', exact: true }).click()
  const holidays = page.locator('.calendar-agenda')
  await expect(holidays.getByText('Christmas Day', { exact: true })).toBeVisible()
  await expect(holidays.getByText('Observance', { exact: true })).toBeVisible()
  await page.goto('/calendar?date=2027-12-27&view=day')
  await expect(holidays.getByText('Christmas Day (substitute day)', { exact: true })).toBeVisible()
  await expect(holidays.getByText('Bank holiday', { exact: true })).toBeVisible()
  await page.goto('/calendar?date=2027-01-04&view=day')
  await page.getByRole('combobox', { name: 'Holidays' }).selectOption('scotland')
  await expect(holidays.getByText('2nd January (substitute day)', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Holidays' })).toHaveValue('scotland')
  await page.getByRole('combobox', { name: 'Holidays' }).selectOption('off')
  await expect(holidays.getByText('2nd January (substitute day)', { exact: true })).toHaveCount(0)

  await page.goto('/settings/notifications')
  await expect(page.getByRole('checkbox', { name: 'Automatic assistance' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Email assistance' })).not.toBeChecked()
  await page.getByRole('combobox', { name: 'Assistance level' }).selectOption('essential')
  await page.getByRole('button', { name: 'Save assistance settings' }).click()
  await expect(page.getByText('Assistance settings saved.')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Assistance level' })).toHaveValue('essential')

  await openModule(page, 'Notes')
  await page.getByRole('button', { name: '+ New notebook' }).click()
  const book = page.getByRole('dialog', { name: 'New notebook' })
  await book.getByLabel('Name', { exact: true }).fill('Ideas')
  await book.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('button', { name: 'Add page' }).click()
  const leaf = page.getByRole('dialog', { name: 'New page' })
  await leaf.getByLabel('Name', { exact: true }).fill('Weekend plans')
  await leaf.getByRole('button', { name: 'Save', exact: true }).click()
  const content = page.getByRole('textbox', { name: 'Page content' })
  await page.route('**/api/v1/notebooks/**/pages/**', (route) =>
    route.request().method() === 'PUT' ? route.abort() : route.continue(),
  )
  await content.fill('Make time to read')
  await expect(page.getByText('Draft kept in this tab.')).toBeVisible()
  await page.unroute('**/api/v1/notebooks/**/pages/**')
  await page.getByRole('button', { name: 'Retry save' }).click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await expect(content).toHaveText('Make time to read')
  await page.getByRole('button', { name: 'Heading 2' }).click()
  await content.fill('Reading list')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await expect(content).toHaveText('Reading list')
  const pageSearch = page.getByRole('searchbox', { name: 'Search pages' })
  await pageSearch.fill('No matching page here')
  await expect(page.getByText('No matching pages.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Clear page search', exact: true }).click()
  await expect(pageSearch).toBeFocused()
  await expect(page.getByRole('button', { name: 'Weekend plans' })).toBeVisible()
  await openModule(page, 'Money')
  await page.getByRole('button', { name: 'Add expense', exact: true }).click()
  const expense = page.getByRole('dialog', { name: 'Add expense' })
  await expect(expense.getByRole('combobox', { name: 'Currency' })).toBeVisible()
  await expense.getByLabel('Name', { exact: true }).fill('Train ticket')
  await expense.getByRole('radio', { name: 'Other', exact: true }).check()
  await expense.getByLabel('Amount (£)', { exact: true }).fill('10.27')
  await expense.getByRole('button', { name: 'Add expense', exact: true }).click()
  await expect(page.getByText('Train ticket')).toBeVisible()
  await page.getByRole('button', { name: 'Add income', exact: true }).click()
  const income = page.getByRole('dialog', { name: 'Add income' })
  await income.getByLabel('Name', { exact: true }).fill('Payday')
  await income.getByLabel('Source', { exact: true }).fill('Weekend work')
  await income.getByLabel('Amount (£)', { exact: true }).fill('100')
  await expect(income.getByRole('combobox', { name: 'Frequency', exact: true })).toHaveCount(0)
  await income.getByRole('button', { name: 'Add income', exact: true }).click()
  await expect(page.getByText(/Weekend work/)).toBeVisible()
  await expect(page.getByText(/Income £100.00/)).toBeVisible()
  await expect(page.getByText('Most spent on', { exact: false })).toContainText('Other')
  await page.getByRole('button', { name: 'Set GBP budget' }).click()
  await page.getByLabel('Budget amount').fill('50')
  await page.getByRole('button', { name: 'Save budget' }).click()
  await expect(page.getByText('£39.73', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Train ticket')).toBeVisible()
  await expect(page.getByText('£39.73', { exact: true })).toBeVisible()

  const nav = page.getByRole('navigation', { name: 'Planner sections' })
  await nav.getByRole('link', { name: 'Today' }).click()
  await expect(page.getByRole('link', { name: 'Updated workout', exact: true })).toBeVisible()
  await expect(
    page
      .locator('.today-schedule-row')
      .filter({ hasText: 'Updated workout' })
      .getByText('Wellbeing · 30 min', { exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Calendar', exact: true })).toHaveCount(0)
  await expect(page.locator('.coming-calendar')).toBeVisible()
  await page
    .locator('.today-responsibilities')
    .getByRole('button', { name: 'Add task', exact: true })
    .click()
  const overdueForm = page.getByRole('dialog', { name: 'Add task' })
  await overdueForm.getByLabel('Name', { exact: true }).fill('Overdue form')
  await overdueForm.getByLabel('Deadline').fill('2020-01-01')
  await overdueForm.getByRole('button', { name: 'Add task', exact: true }).click()
  const overdueTask = page.locator('.today-schedule-row').filter({ hasText: 'Overdue form' })
  await expect(overdueTask.getByText('Overdue 1 Jan', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: '1 overdue task', exact: true })).toHaveCount(0)
  await page.reload()
  await expect(overdueTask.getByText('Overdue 1 Jan', { exact: true })).toBeVisible()
  await overdueTask
    .getByRole('button', { name: 'Complete scheduled Overdue form', exact: true })
    .click()
  await expect(overdueTask.getByText('Overdue 1 Jan', { exact: true })).toHaveCount(0)
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Reopen scheduled Updated workout', exact: true }).click()
  const completeWorkout = page.getByRole('button', {
    name: 'Complete scheduled Updated workout',
    exact: true,
  })
  await completeWorkout.click()
  await expect(
    page.getByRole('button', { name: 'Reopen scheduled Updated workout', exact: true }),
  ).toBeVisible()

  await expect(page.getByRole('heading', { name: 'Quick check-in', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Good', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.goto('/settings/workspace#capabilities')
  await page.getByRole('checkbox', { name: 'Fitness', exact: true }).uncheck()
  await page.getByRole('button', { name: 'Save workspace' }).click()
  await nav.getByRole('link', { name: 'My Life' }).click()
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Fitness', exact: true }),
  ).toHaveCount(0)
  await nav.getByRole('link', { name: 'Today' }).click()
  await expect(page.getByRole('heading', { name: 'Quick check-in' })).toBeVisible()
  await expect(page.getByText('Updated workout')).toHaveCount(0)

  await openModule(page, 'Tasks')
  await page.getByLabel('Task name', { exact: true }).fill('Quick appointment')
  await page.getByLabel('Task time (optional)').fill('9:00')
  await page.getByRole('combobox', { name: 'AM or PM' }).selectOption('PM')
  await page.getByRole('button', { name: 'High', exact: true }).click()
  await page.getByRole('button', { name: 'Add task', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Quick appointment', exact: true })).toBeVisible()
  await expect(page.getByText('21:00', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Open task editor', exact: true }).click()
  const past = page.getByRole('dialog', { name: 'Add task' })
  await past.getByLabel('Name', { exact: true }).fill('Carry-over appointment')
  await past.getByLabel('Date', { exact: true }).fill('2024-05-01')
  await past.getByRole('button', { name: 'Add task', exact: true }).click()
  await expect(page.getByText(/Carry-over appointment/)).toBeVisible()
  await page.getByRole('button', { name: 'Move all to today', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'Carry-over appointment', exact: true }),
  ).toBeVisible()
  await openModule(page, 'Calendar')
  await expect(page.getByRole('heading', { name: 'This month’s highlights' })).toBeVisible()
  expect(
    await page.evaluate(async () => {
      await document.fonts.ready
      return (
        getComputedStyle(document.documentElement).fontFamily.includes('Poppins') &&
        document.fonts.check('400 16px Poppins')
      )
    }),
  ).toBe(true)

  if (testPush) {
    await page.goto('/settings/notifications')
    if (await page.evaluate(() => Notification.permission === 'denied')) {
      await expect(page.getByRole('button', { name: 'Subscribe this browser' })).toBeDisabled()
    }
    await page.addInitScript(() => {
      Object.defineProperty(Notification, 'permission', { get: () => 'granted' })
    })
    await page.reload()
    const pushEnabled = page.getByRole('checkbox', { name: 'Browser push', exact: true })
    await expect(pushEnabled).not.toBeChecked()
    await pushEnabled.check()
    await page.getByRole('button', { name: 'Save assistance settings' }).click()
    await expect(page.getByText('Assistance settings saved.')).toBeVisible()
    const subscribe = page.getByRole('button', { name: 'Subscribe this browser' })
    await expect(subscribe).toBeEnabled()
    await subscribe.click()
    await expect(page.getByText('This browser is subscribed.', { exact: true })).toBeVisible()
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const registration = await navigator.serviceWorker.getRegistration('/')
          return Boolean(registration?.active?.scriptURL.includes('/dayfold-push.js'))
        }),
      )
      .toBe(true)
    const removed = page.waitForResponse(
      (response) =>
        response.url().includes('/push/subscriptions/') && response.request().method() === 'DELETE',
    )
    await page.getByRole('link', { name: 'Profile', exact: true }).click()
    await page.getByRole('button', { name: 'Sign out' }).click()
    expect((await removed).status()).toBe(204)
    await expect(page).toHaveURL(/\/login$/)
  }

  const fresh = await browser.newContext({ baseURL })
  try {
    const other = await fresh.newPage()
    await other.goto('/money')
    await other.getByLabel('Email', { exact: true }).fill(email)
    await other.getByLabel('Password', { exact: true }).fill(password)
    await other.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expectPersistedRecord(other, other.getByText('Train ticket'))
    await expect(other.getByText('£39.73', { exact: true })).toBeVisible()
    await other.setViewportSize({ width: 390, height: 844 })
    expect(await other.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    )
    await openModule(other, 'Notes')
    await expectPersistedRecord(other, other.getByText('Weekend plans', { exact: true }))
    expect(await other.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    )
    await other.getByLabel('Account menu', { exact: true }).click()
    await other.locator('.account-menu').getByRole('link', { name: 'Profile', exact: true }).click()
    const download = other.waitForEvent('download', { timeout: 15_000 })
    await other.getByRole('button', { name: 'Download my data' }).click()
    expect((await download).suggestedFilename()).toBe('dayfold-account.json')
    const deleteAccount = other.getByRole('button', { name: 'Delete account', exact: true })
    await deleteAccount.focus()
    await other.keyboard.press('Enter')
    const confirmation = other.getByRole('dialog', { name: 'Delete your Dayfold account' })
    await expect(confirmation).toBeVisible()
    await expect(confirmation.getByRole('button', { name: 'Close dialog' })).toBeFocused()
    await other.keyboard.press('Escape')
    await expect(confirmation).toHaveCount(0)
    await expect(deleteAccount).toBeFocused()
    await deleteAccount.click()
    await confirmation.getByLabel('Password', { exact: true }).fill(password)
    await confirmation.getByLabel('Type DELETE to confirm').fill('DELETE')
    await confirmation.getByRole('button', { name: 'Permanently delete my account' }).click()
    await expect(other.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible()
    await other.goto('/money')
    await expect(other).toHaveURL(/\/login$/)
  } finally {
    await fresh.close()
  }
})
