import { defineConfig } from '@playwright/test'

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:4178'
if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(baseURL).hostname)) {
  throw new Error('Playwright requires a local test app backed by an isolated database')
}

export default defineConfig({
  testDir: './test',
  workers: 1,
  timeout: 100_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    browserName: process.env.PLAYWRIGHT_BROWSER === 'firefox' ? 'firefox' : 'chromium',
    launchOptions:
      process.env.PLAYWRIGHT_BROWSER !== 'firefox' && process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
        ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
        : undefined,
  },
})
