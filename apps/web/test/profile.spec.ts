import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

test('edits profile details and keeps account preferences connected to the workspace', async ({
  page,
  baseURL,
}) => {
  await page.goto('/register')
  await page.getByLabel('Name', { exact: true }).fill('Profile review')
  await page.getByLabel('Email', { exact: true }).fill('profile-' + randomUUID() + '@example.com')
  await page.getByLabel('Password', { exact: true }).fill('Profile-test-password-123')
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await page.getByRole('button', { name: /^Continue with/ }).click()
  await page.getByRole('button', { name: 'Skip tour' }).click()

  await page.getByLabel('Account menu', { exact: true }).click()
  await page.locator('.account-menu').getByRole('link', { name: 'Profile', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Profile review', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Edit name', exact: true }).click()
  const editor = page.getByRole('dialog', { name: 'Edit profile name' })
  await editor.getByLabel('Display name').fill('   ')
  await expect(editor.getByRole('button', { name: 'Save name' })).toBeDisabled()
  await editor.getByLabel('Display name').fill('  Alex Hart  ')
  const rename = page.waitForResponse(
    (response) =>
      response.url().endsWith('/auth/update-user') && response.request().method() === 'POST',
  )
  await editor.getByRole('button', { name: 'Save name' }).click()
  const response = await rename
  expect(response.ok()).toBe(true)
  await expect(page.getByRole('heading', { name: 'Alex Hart', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Alex Hart', exact: true })).toBeVisible()

  const origin = baseURL ?? ''
  const wrongAccount = await page.request.post(response.url(), {
    headers: { Origin: origin, 'X-Dayfold-Account': randomUUID() },
    data: { name: 'Wrong account' },
  })
  expect(wrongAccount.status()).toBe(412)
  const invalid = await page.request.post(response.url(), {
    headers: { Origin: origin },
    data: { name: '   ' },
  })
  expect(invalid.status()).toBe(400)

  const startOfWeek = page.getByLabel('Start of week', { exact: true })
  await startOfWeek.selectOption('0')
  await expect(page.getByRole('status').filter({ hasText: 'Preferences saved.' })).toBeVisible()
  const settings = page.getByRole('navigation', { name: 'Settings sections' })
  await expect(settings.getByRole('link')).toHaveText(['Profile', 'Notifications'])
  await page.goto('/settings/profile#appearance')
  await expect(page.getByRole('heading', { name: 'Appearance', exact: true })).toBeFocused()
  await page.getByRole('button', { name: 'Dark', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('radio', { name: 'Slate', exact: true }).check()
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'slate')
  await page.reload()
  await expect(startOfWeek).toHaveValue('0')
  await expect(page.getByRole('button', { name: 'Dark', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('radio', { name: 'Olive', exact: true })).toBeChecked()

  await page.goto('/settings/profile#privacy')
  await expect(page.getByRole('heading', { name: 'Data & privacy', exact: true })).toBeFocused()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download my data', exact: true }).click()
  expect((await download).suggestedFilename()).toBe('dayfold-account.json')
  await page.getByRole('button', { name: 'Delete account', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Delete your Dayfold account' })).toBeVisible()
  await page.keyboard.press('Escape')

  const home = page.getByRole('switch', { name: 'Home', exact: true })
  await expect(home).toBeChecked()
  await home.click()
  await expect(home).not.toBeChecked()
  await page.reload()
  await expect(home).not.toBeChecked()
  await page.getByRole('button', { name: 'Reset spaces', exact: true }).click()
  await expect(home).toBeChecked()
  await page.getByRole('button', { name: 'Move Home up', exact: true }).click()
  await expect(page.locator('.profile-space label strong').first()).toHaveText('Home')
  await page.getByRole('button', { name: 'Reset spaces', exact: true }).click()
  await expect(page.locator('.profile-space label strong').first()).toHaveText('Wellbeing')

  await settings.getByRole('link', { name: 'Notifications', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible()
  const inApp = page.getByRole('switch', { name: 'In-app notifications', exact: true })
  const wasChecked = await inApp.isChecked()
  await inApp.click()
  await expect(inApp).toHaveJSProperty('checked', !wasChecked)
  await page.reload()
  await expect(
    page.getByRole('switch', { name: 'In-app notifications', exact: true }),
  ).toHaveJSProperty('checked', !wasChecked)
  await page.getByLabel('Quiet hours start', { exact: true }).fill('22:00')
  await page.getByLabel('Quiet hours end', { exact: true }).fill('07:00')
  await page.getByRole('button', { name: 'Save assistance settings' }).click()
  await expect(page.getByText('Assistance settings saved.', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Quiet hours start', { exact: true })).toHaveValue('22:00')
  await expect(page.getByLabel('Quiet hours end', { exact: true })).toHaveValue('07:00')
  await page.goto('/settings/workspace')
  await expect(page.getByRole('heading', { name: 'Your modules', exact: true })).toBeVisible()
  await page.goto('/settings/preferences')
  await expect(page.getByLabel('Time zone', { exact: true })).toBeVisible()
})
