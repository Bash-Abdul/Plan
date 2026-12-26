import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

test('plans across domains while retaining filters and canonical task completion', async ({
  page,
  baseURL,
}) => {
  await page.goto('/register')
  await page.getByLabel('Name', { exact: true }).fill('Weekly planning')
  await page.getByLabel('Email', { exact: true }).fill('planning-' + randomUUID() + '@example.com')
  await page.getByLabel('Password', { exact: true }).fill('Planning-test-password-123')
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await page.getByRole('button', { name: /^Continue with/ }).click()
  await page.getByRole('button', { name: 'Skip tour' }).click()

  await page.goto('/today?holidays=off')
  const nav = page.getByRole('navigation', { name: 'Planner sections' })
  await nav.getByRole('link', { name: 'Plan', exact: true }).click()
  await expect(page).toHaveURL(/\/plan\?holidays=off$/)
  const grid = page.getByRole('region', { name: 'Weekly schedule' })
  await expect(grid.getByText('Nothing on the calendar for these dates.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'A few things to plan' })).toHaveCount(0)

  const schedule = page.waitForResponse((response) => response.url().includes('/api/v1/schedule?'))
  await page.reload()
  const scheduleUrl = new URL((await schedule).url())
  const date = scheduleUrl.searchParams.get('from')
  expect(date).toBeTruthy()
  const headers = { Origin: baseURL ?? '' }
  const endpoint = scheduleUrl.origin + '/api/v1'
  const task = await page.request.post(endpoint + '/tasks', {
    data: { title: 'File the paperwork', scheduledDate: date, scheduledTime: '09:00' },
    headers,
  })
  expect(task.ok()).toBe(true)
  const workout = await page.request.post(endpoint + '/fitness/plans', {
    data: { title: 'Morning walk', date, time: '08:00', duration: 45 },
    headers,
  })
  expect(workout.ok()).toBe(true)

  await page.reload()
  await expect(grid.getByRole('link', { name: 'File the paperwork, Task, 09:00' })).toBeVisible()
  const walk = grid.getByRole('link', { name: 'Morning walk, Workout, 08:00–08:45' })
  await expect(walk).toBeVisible()
  await page.getByText('Calendar filters', { exact: true }).click()
  await page.getByRole('checkbox', { name: 'Workouts', exact: true }).click()
  await expect(walk).toHaveCount(0)
  await page.reload()
  await expect(walk).toHaveCount(0)
  await page.getByText('Calendar filters', { exact: true }).click()
  await expect(page.getByRole('checkbox', { name: 'Workouts', exact: true })).not.toBeChecked()
  await page.getByRole('checkbox', { name: 'Workouts', exact: true }).click()
  await expect(walk).toBeVisible()

  const completion = page.getByRole('button', { name: 'Complete File the paperwork' })
  await completion.click()
  await expect(completion).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(completion).toHaveAttribute('aria-pressed', 'true')

  await grid.getByRole('link', { name: 'File the paperwork, Task, 09:00' }).click()
  await expect(page).toHaveURL(/\/tasks\?/)
  await expect(page.getByRole('dialog', { name: 'Edit task' })).toBeVisible()
})
