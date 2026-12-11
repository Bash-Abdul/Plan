import { plannerCandidates, quietUntil } from '../dist/assistance/assistance-policy.js'
import { defaultAssistance } from '../dist/assistance/assistance.types.js'
import { briefings } from '../dist/assistance/briefings.js'

test('quiet-hour deferral follows local time across both daylight saving transitions', () => {
  const settings = { ...defaultAssistance(), quietStart: '22:00', quietEnd: '02:30' }
  expect(quietUntil(new Date('2026-03-29T00:15Z'), 'Europe/London', settings)?.toISOString()).toBe(
    '2026-03-29T01:30:00.000Z',
  )
  expect(quietUntil(new Date('2026-10-25T00:30Z'), 'Europe/London', settings)?.toISOString()).toBe(
    '2026-10-25T02:30:00.000Z',
  )
})

test('budget thresholds use exact minor units and independent currency windows', () => {
  const base = {
    userId: 'planner',
    now: new Date('2026-12-11T10:00Z'),
    zone: 'UTC',
    settings: { ...defaultAssistance(), enabled: true },
    activities: [],
    overdue: [],
    backlog: [],
    lowStock: [],
    checkInMissing: false,
    training: null,
    weekStart: '2026-12-07',
    month: '2026-12',
  }
  const results = plannerCandidates({
    ...base,
    budgets: [
      { currency: 'GBP', budgetMinor: '10000', spentMinor: '7999' },
      { currency: 'EUR', budgetMinor: '10000', spentMinor: '8000' },
      { currency: 'JPY', budgetMinor: '9007199254740993', spentMinor: '9007199254740993' },
    ],
  })
  expect(results.map(({ key }) => key)).toEqual([
    'budget-threshold:2026-12:JPY:100',
    'budget-threshold:2026-12:EUR:80',
  ])
})

test('weekly and monthly briefings use local period keys and keep exact amounts out of email', () => {
  const today = '2027-02-01'
  const results = briefings({
    userId: 'planner',
    now: new Date(today + 'T19:30Z'),
    zone: 'Europe/London',
    locale: 'en-GB',
    today,
    weekStart: today,
    monthStart: today,
    previousMonth: '2027-01-01',
    settings: { ...defaultAssistance(), enabled: true, weeklyDay: 1, frequency: 'weekly' },
    activities: [
      { kind: 'workout', date: '2027-01-31', state: 'completed' },
      { kind: 'meal', date: '2027-02-05', state: 'open' },
    ],
    overdue: 0,
    unscheduled: 0,
    checkInMissing: false,
    conflicts: 0,
    monthlyTotals: [
      {
        currency: 'GBP',
        incomeMinor: '900719925474099301',
        spentMinor: '12345',
        budgetMinor: null,
      },
    ],
  })
  expect(results.map(({ key }) => key)).toEqual(['weekly:2027-01-25', 'monthly:2027-01-01'])
  expect(results[0].lines).toEqual([
    'In the last complete week: 1 workout',
    'In the next seven days: 1 planned meal',
  ])
  expect(results[1].privateLines[0]).toContain('£9,007,199,254,740,993.01')
  expect(results[1].lines.join(' ')).not.toContain('£')
})
