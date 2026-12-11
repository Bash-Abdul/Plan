import { AccountRateLimit } from '../dist/auth/account-rate-limit.js'
import { ReminderSourceService } from '../dist/reminders/reminder-source.service.js'

const task = {
  title: 'First coffee',
  seriesId: 'series',
  scheduledDate: '2026-03-28',
  completedAt: null,
}
const dates = ['2026-03-28', '2026-03-29', '2026-03-30']
const sources = new ReminderSourceService(
  { get: async () => task },
  {},
  {},
  {
    occurrences: async () =>
      dates.map((date) => ({ date, state: 'open', plan: { time: '01:30' } })),
  },
  {
    getPreferences: async () => ({ timezone: 'Europe/London' }),
    moduleVisibility: async () => ({ enabled: true, visibilityChangedAt: null }),
  },
)
const reminder = {
  userId: 'account',
  source: 'task',
  sourceId: 'task',
  offsetMinutes: 10,
  explicitAt: null,
  occurrenceDate: null,
  retired: false,
}

test('relative recurring reminder uses wall time across the DST gap before subtracting the offset', async () => {
  const plans = await sources.plans(reminder, new Date('2026-03-28T00:00:00Z'))
  expect(plans.map(({ dueAt }) => dueAt.toISOString())).toEqual([
    '2026-03-28T01:20:00.000Z',
    '2026-03-29T01:20:00.000Z',
    '2026-03-30T00:20:00.000Z',
  ])
  expect(plans.map(({ occurrenceDate }) => occurrenceDate)).toEqual(dates)
})

test('account budgets are independent, bounded by policy and include Retry-After', () => {
  const limits = new AccountRateLimit()
  const headers = new Map()
  const response = { setHeader: (name, value) => headers.set(name, value) }
  for (let i = 0; i < 12; i += 1) limits.enforce('owner', 'reminder', response, 1000)
  expect(() => limits.enforce('owner', 'reminder', response, 2000)).toThrow('Too many requests')
  expect(headers.get('Retry-After')).toBe(59)
  expect(() => limits.enforce('other', 'reminder', response, 2000)).not.toThrow()
  expect(() => limits.enforce('owner', 'read', response, 2000)).not.toThrow()
  expect(() => limits.enforce('owner', 'reminder', response, 61_000)).not.toThrow()
})
