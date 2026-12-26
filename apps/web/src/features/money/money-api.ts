import type { RepeatRule } from '../../shared/planner/recurrence-fields'

export type MoneyKind = 'expense' | 'bill' | 'income'

const spendingChoices = [
  ['Groceries', 'sage'],
  ['Rent', 'blush'],
  ['Gas', 'blue'],
  ['Bills & subscriptions', 'amber'],
  ['Loans', 'accent-ink'],
  ['Fun', 'tint-lilac'],
  ['Clothing', 'tint-peach'],
  ['Other', 'muted'],
] as const

export const spendingCategories = spendingChoices.map(([category]) => category)

export function spendingColor(category: string | null, index: number): string {
  const saved = spendingChoices.find(([label]) => label === category)
  const alternatives = ['sage', 'blue', 'blush', 'amber', 'accent-ink', 'tint-lilac']
  return 'var(--' + (saved?.[1] ?? alternatives[index % alternatives.length]) + ')'
}

export interface MoneyEntry {
  id: string
  kind: MoneyKind
  title: string
  category: string | null
  source: string | null
  date: string
  currency: string
  amountMinor: string
  repeat?: RepeatRule | null
  paid: boolean
  recurring: boolean
  editable: boolean
  automaticPayment: boolean
}

export interface CurrencyTotal {
  currency: string
  incomeMinor: string
  spentMinor: string
  budgetMinor: string | null
}

export interface MoneyPeriod {
  entries: MoneyEntry[]
  totals: CurrencyTotal[]
  spending: { currency: string; category: string | null; amountMinor: string; grouped: boolean }[]
  truncated: boolean
}

function fractionDigits(currency: string): number {
  const format = new Intl.NumberFormat('en', { style: 'currency', currency })
  return format.resolvedOptions().maximumFractionDigits ?? 2
}

export function toMinorUnits(input: string, currency: string): string | null {
  const value = input.trim().replace(',', '.')
  if (!/^\d{1,15}(?:\.\d{1,4})?$/.test(value)) return null
  const [whole, fraction = ''] = value.split('.')
  const digits = fractionDigits(currency)
  if (fraction.length > digits) return null
  const minor = String(BigInt(whole + fraction.padEnd(digits, '0')))
  return minor.length <= 15 ? minor : null
}

export function amountForInput(minor: string, currency: string): string {
  const digits = fractionDigits(currency)
  if (!digits) return minor
  const value = minor.padStart(digits + 1, '0')
  return value.slice(0, -digits) + '.' + value.slice(-digits)
}

export function formatMoney(minor: string, currency: string, locale: string): string {
  const value = BigInt(minor)
  const digits = fractionDigits(currency)
  const factor = 10n ** BigInt(digits)
  const absolute = value < 0n ? -value : value
  const whole = absolute / factor
  const fraction = String(absolute % factor).padStart(digits, '0')
  const format = new Intl.NumberFormat(locale, { style: 'currency', currency })
  const decimal = new Intl.NumberFormat(locale, { useGrouping: false })
  const signed = value < 0n ? (whole ? -whole : -0) : whole
  return format
    .formatToParts(signed)
    .map(({ type, value }) =>
      type === 'fraction'
        ? [...fraction].map((digit) => decimal.format(BigInt(digit))).join('')
        : value,
    )
    .join('')
}

export function financeView(
  params: URLSearchParams,
): 'overview' | 'transactions' | 'bills' | 'budgets' {
  const view = params.get('section')
  if (view === 'spending' || view === 'income') return 'transactions'
  if (view === 'transactions' || view === 'bills' || view === 'budgets') return view
  return 'overview'
}
