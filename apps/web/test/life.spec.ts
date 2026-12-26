import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function setup(page: Page, name: string): Promise<void> {
  await page.goto('/register')
  await page.getByLabel('Name', { exact: true }).fill(name)
  await page.getByLabel('Email', { exact: true }).fill('life-' + randomUUID() + '@example.com')
  await page.getByLabel('Password', { exact: true }).fill('Isolated-testing-password-123')
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await page.getByRole('button', { name: /^Continue with/ }).click()
  await page.getByRole('button', { name: 'Skip tour' }).click()
}

test('persists personal space preferences without changing module visibility', async ({
  page,
  browser,
  baseURL,
}) => {
  await setup(page, 'Space owner')
  const preferencesResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/users/me/life-spaces') && response.request().method() === 'GET',
  )
  await page.goto('/my-life')
  const response = await preferencesResponse
  const endpoint = response.url()
  const headers = { Origin: baseURL ?? '' }
  expect(await response.json()).toEqual({ visible: ['wellbeing', 'home', 'finances'] })
  const modulePath = endpoint.replace(/life-spaces$/, 'modules')
  const before = await (await page.request.get(modulePath, { headers })).json()
  for (const visible of [['wellbeing', 'wellbeing'], ['made-up-space']]) {
    expect((await page.request.put(endpoint, { data: { visible }, headers })).status()).toBe(400)
  }

  await page.getByRole('button', { name: 'Manage spaces', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Manage spaces' })
  await dialog.getByRole('button', { name: 'Move Finances up', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Hide Wellbeing', exact: true })).toBeEnabled()
  await dialog.getByRole('button', { name: 'Hide Wellbeing', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Add Wellbeing', exact: true })).toBeEnabled()
  await page.reload()
  await expect(page.locator('.life-spaces-grid').getByRole('heading', { level: 2 })).toHaveText([
    'Finances',
    'Home',
  ])
  await expect(
    page.getByRole('navigation', { name: 'My Life spaces' }).getByRole('link'),
  ).toHaveText(['Finances', 'Home'])
  expect(await (await page.request.get(modulePath, { headers })).json()).toEqual(before)

  await expect(dialog).toBeVisible()
  await dialog.getByRole('link', { name: 'Planner tools', exact: true }).click()
  await expect(page).toHaveURL(/\/settings\/profile#capabilities$/)
  await expect(page.getByRole('heading', { name: 'Your modules', exact: true })).toBeVisible()

  const second = await browser.newContext({ baseURL })
  try {
    const guest = await second.newPage()
    expect((await guest.request.get(endpoint, { headers })).status()).toBe(401)
    await setup(guest, 'Other account')
    expect(await (await guest.request.get(endpoint, { headers })).json()).toEqual({
      visible: ['wellbeing', 'home', 'finances'],
    })
  } finally {
    await second.close()
  }
})

test('opens My Life capabilities directly and preserves the date through browser history', async ({
  page,
}) => {
  await setup(page, 'Workspace navigation')
  const date = '2026-10-12'
  await page.goto('/my-life/home?date=' + date)
  await expect(page.getByRole('heading', { name: 'Home', level: 1 })).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Home sections' })
    .getByRole('link', { name: 'Shopping lists' })
    .click()
  await expect(page.getByRole('heading', { name: 'Shopping lists', level: 1 })).toBeVisible()
  const home = page.getByRole('navigation', { name: 'Home sections' })
  const shopping = home.getByRole('link', { name: 'Shopping lists' })
  const meals = home.getByRole('link', { name: 'Meal planning' })
  await expect(shopping).toHaveAttribute('aria-current', 'page')
  await meals.click()
  await expect(meals).toHaveAttribute('aria-current', 'page')
  expect(new URL(page.url()).searchParams.get('date')).toBe(date)
  await page.goBack()
  await expect(shopping).toHaveAttribute('aria-current', 'page')
  await page.goForward()
  await expect(meals).toHaveAttribute('aria-current', 'page')

  await page.goto('/my-life/wellbeing?date=' + date)
  await expect(page.getByRole('heading', { name: 'Wellbeing', level: 1 })).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Wellbeing sections' })
    .getByRole('link', { name: 'Fitness' })
    .click()
  await expect(page.getByRole('heading', { name: 'Fitness', level: 1 })).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Wellbeing sections' })
    .getByRole('link', { name: 'Personal records' })
    .click()
  await expect(page.getByRole('heading', { name: 'Personal records', level: 1 })).toBeVisible()
  expect(new URL(page.url()).searchParams.get('date')).toBe(date)

  await page.goto('/money?section=income&date=' + date)
  const finances = page.getByRole('navigation', { name: 'Finances sections' })
  await expect(finances.getByRole('link', { name: 'Transactions' })).toHaveAttribute(
    'aria-current',
    'page',
  )
})

test('opens nested planner navigation on mobile and retains the active view after reload', async ({
  page,
}) => {
  await setup(page, 'Mobile navigation')
  await page.setViewportSize({ width: 390, height: 844 })
  const menu = page.getByRole('button', { name: 'Planner navigation' })
  const nav = page.getByRole('navigation', { name: 'Planner sections' })
  await expect(nav).toBeHidden()
  await menu.click()
  await nav.getByRole('link', { name: 'My Life', exact: true }).click()
  await expect(page).toHaveURL(/\/my-life$/)
  await expect(menu).toHaveAttribute('aria-expanded', 'false')

  await menu.click()
  const spaces = nav.getByRole('navigation', { name: 'My Life spaces' })
  await spaces.getByRole('link', { name: 'Wellbeing', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Wellbeing', level: 1 })).toBeVisible()
  await menu.click()
  const fitness = spaces
    .getByRole('navigation', { name: 'Wellbeing sections' })
    .getByRole('link', { name: 'Fitness', exact: true })
  await fitness.click()
  await expect(page.getByRole('heading', { name: 'Fitness', level: 1 })).toBeVisible()
  await page.reload()
  await menu.click()
  await expect(fitness).toHaveAttribute('aria-current', 'page')
  await fitness.focus()
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()
  await expect(nav).toBeHidden()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
