import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import type { MoneyFields, MoneyKind, MoneyRecord, SpendingCategory } from './money.types.js'

const paymentFields = {
  entryId: true,
  date: true,
  title: true,
  category: true,
  source: true,
  currency: true,
  amountMinor: true,
  entry: { select: { retired: true, kind: true, automaticPayment: true, seriesId: true } },
} as const
type PaymentSnapshot = MoneyFields<bigint> & {
  entryId: string
  entry: { retired: boolean; kind: MoneyKind; automaticPayment: boolean; seriesId: string | null }
}
type RecordInput = Omit<MoneyRecord, 'id' | 'retired'>
interface PeriodRecords {
  transactions: MoneyRecord[]
  schedules: MoneyRecord[]
  payments: PaymentSnapshot[]
  transactionTotals: { kind: string; currency: string; amount: bigint }[]
  paymentTotals: { kind: MoneyKind; currency: string; amount: bigint }[]
  budgets: { currency: string; amountMinor: bigint }[]
}

export const MONEY_LIST_LIMIT = 100
const order = [{ date: 'asc' as const }, { id: 'asc' as const }]

@Injectable()
export class MoneyRepository {
  constructor(private readonly db: Database) {}

  atomically<T>(operation: () => Promise<T>): Promise<T> {
    return this.db.transaction(operation)
  }

  async lockEntry(userId: string, id: string): Promise<boolean> {
    const rows = await this.db.persistence.$queryRaw<{ id: string }[]>`
      SELECT id FROM "MoneyEntry" WHERE id = ${id}::uuid AND "userId" = ${userId} FOR UPDATE
    `
    return rows.length > 0
  }

  find(userId: string, id: string): Promise<MoneyRecord | null> {
    return this.db.persistence.moneyEntry.findUnique({ where: { userId, id } })
  }

  async create(userId: string, input: RecordInput): Promise<void> {
    await this.db.persistence.moneyEntry.create({ data: { userId, ...input } })
  }

  async replace(userId: string, id: string, input: RecordInput): Promise<void> {
    await this.db.persistence.moneyEntry.update({ where: { userId, id }, data: input })
  }

  async retire(userId: string, id: string): Promise<void> {
    await this.db.persistence.moneyEntry.update({ where: { userId, id }, data: { retired: true } })
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.db.persistence.moneyEntry.delete({ where: { userId, id } })
  }

  async hasPayments(entryId: string): Promise<boolean> {
    return Boolean(
      await this.db.persistence.billPayment.findFirst({
        where: { entryId },
        select: { entryId: true },
      }),
    )
  }

  async savePayment(entryId: string, fields: MoneyFields<bigint>): Promise<void> {
    const { date } = fields
    await this.db.persistence.billPayment.upsert({
      where: { entryId_date: { entryId, date } },
      create: { entryId, ...fields },
      update: {},
    })
  }

  async removePayment(entryId: string, date: string): Promise<void> {
    await this.db.persistence.billPayment.deleteMany({ where: { entryId, date } })
  }

  async budget(
    userId: string,
    month: string,
    currency: string,
    amountMinor: bigint,
  ): Promise<void> {
    await this.db.persistence.moneyBudget.upsert({
      where: { userId_month_currency: { userId, month, currency } },
      create: { userId, month, currency, amountMinor },
      update: { amountMinor },
    })
  }

  spending(userId: string, from: string, to: string): Promise<SpendingCategory[]> {
    return this.db.persistence.$queryRaw<SpendingCategory[]>`
      WITH expenses AS (
        SELECT currency, category, "amountMinor" FROM "MoneyEntry"
        WHERE "userId" = ${userId} AND kind = 'expense' AND date >= ${from} AND date < ${to}
        UNION ALL
        SELECT payment.currency, payment.category, payment."amountMinor" FROM "BillPayment" payment
        JOIN "MoneyEntry" bill ON bill.id = payment."entryId"
        WHERE bill."userId" = ${userId} AND bill.kind = 'bill' AND payment.date >= ${from} AND payment.date < ${to}
      ), ranked AS (
        SELECT currency, category, SUM("amountMinor") AS amount,
          row_number() OVER (PARTITION BY currency ORDER BY SUM("amountMinor") DESC, category) AS rank
        FROM expenses GROUP BY currency, category
      ), categories AS (
        SELECT currency, category, amount, false AS grouped FROM ranked WHERE rank <= 12
        UNION ALL
        SELECT currency, NULL, SUM(amount), true FROM ranked WHERE rank > 12 GROUP BY currency
      )
      SELECT currency, category, amount::text AS "amountMinor", grouped
      FROM categories ORDER BY currency, grouped, amount DESC, category
    `
  }

  confirmedDates(
    userId: string,
    entryIds: string[],
    from: string,
    to: string,
  ): Promise<{ entryId: string; date: string }[]> {
    return this.db.persistence.billPayment.findMany({
      where: { entryId: { in: entryIds }, entry: { userId }, date: { gte: from, lt: to } },
      select: { entryId: true, date: true },
    })
  }

  async commitments(
    userId: string,
    from: string,
    to: string,
  ): Promise<{ schedules: MoneyRecord[]; payments: PaymentSnapshot[] }> {
    const db = this.db.persistence
    const date = { gte: from, lt: to }
    const [schedules, payments] = await Promise.all([
      db.moneyEntry.findMany({
        where: {
          userId,
          kind: 'bill',
          retired: false,
          OR: [
            { seriesId: null, date },
            {
              series: {
                versions: {
                  some: {
                    startDate: { lt: to },
                    effectiveOn: { lt: to },
                    AND: [
                      { OR: [{ endsBefore: null }, { endsBefore: { gt: from } }] },
                      { OR: [{ until: null }, { until: { gte: from } }] },
                    ],
                  },
                },
              },
            },
          ],
        },
        orderBy: order,
        take: 301,
      }),
      db.billPayment.findMany({
        where: { date, entry: { userId, kind: 'bill' } },
        orderBy: [{ date: 'asc' }, { entryId: 'asc' }],
        take: 301,
        select: paymentFields,
      }),
    ])
    return { schedules, payments }
  }

  async period(userId: string, from: string, to: string, month?: string): Promise<PeriodRecords> {
    const db = this.db.persistence
    const date = { gte: from, lt: to }
    const kinds: MoneyKind[] = ['income', 'expense']
    const transactions = { userId, date, kind: { in: kinds }, seriesId: null }
    const payments = { date, entry: { userId } }
    const [rows, schedules, snapshots, totals, paid, budgets] = await Promise.all([
      db.moneyEntry.findMany({ where: transactions, orderBy: order, take: MONEY_LIST_LIMIT + 1 }),
      db.moneyEntry.findMany({
        where: {
          userId,
          retired: false,
          OR: [
            { kind: 'bill', seriesId: null, date },
            {
              series: {
                versions: {
                  some: {
                    startDate: { lt: to },
                    effectiveOn: { lt: to },
                    AND: [
                      { OR: [{ endsBefore: null }, { endsBefore: { gt: from } }] },
                      { OR: [{ until: null }, { until: { gte: from } }] },
                    ],
                  },
                },
              },
            },
          ],
        },
        orderBy: order,
        take: MONEY_LIST_LIMIT + 1,
      }),
      db.billPayment.findMany({
        where: payments,
        orderBy: [{ date: 'asc' }, { entryId: 'asc' }],
        take: MONEY_LIST_LIMIT + 1,
        select: paymentFields,
      }),
      db.moneyEntry.groupBy({
        by: ['currency', 'kind'],
        where: transactions,
        _sum: { amountMinor: true },
      }),
      db.$queryRaw<{ currency: string; kind: MoneyKind; amount: string }[]>`
        SELECT payment.currency, entry.kind, SUM(payment."amountMinor")::text AS amount
        FROM "BillPayment" payment
        JOIN "MoneyEntry" entry ON entry.id = payment."entryId"
        WHERE entry."userId" = ${userId} AND payment.date >= ${from} AND payment.date < ${to}
        GROUP BY payment.currency, entry.kind
      `,
      month
        ? db.moneyBudget.findMany({
            where: { userId, month },
            select: { currency: true, amountMinor: true },
          })
        : [],
    ])
    return {
      transactions: rows,
      schedules,
      payments: snapshots,
      budgets,
      transactionTotals: totals.map(({ currency, kind, _sum }) => ({
        currency,
        kind,
        amount: _sum.amountMinor ?? 0n,
      })),
      paymentTotals: paid.map(({ kind, currency, amount }) => ({
        kind,
        currency,
        amount: BigInt(amount),
      })),
    }
  }
}
