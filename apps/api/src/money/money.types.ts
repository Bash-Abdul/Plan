import type { RepeatRule } from '../recurrence/recurrence.types.js'

export const MONEY_KINDS = ['income', 'expense', 'bill'] as const
export type MoneyKind = (typeof MONEY_KINDS)[number]

export interface MoneyFields<Amount = string> {
  title: string
  category: string | null
  source: string | null
  date: string
  currency: string
  amountMinor: Amount
}

export interface MoneyRecord extends MoneyFields<bigint> {
  id: string
  kind: MoneyKind
  seriesId: string | null
  retired: boolean
  automaticPayment: boolean
}

export interface MoneyEntry extends MoneyFields {
  id: string
  kind: MoneyKind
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

export interface SpendingCategory {
  currency: string
  category: string | null
  amountMinor: string
  grouped: boolean
}

export interface MoneyPeriod {
  entries: MoneyEntry[]
  totals: CurrencyTotal[]
  spending: SpendingCategory[]
  truncated: boolean
}
