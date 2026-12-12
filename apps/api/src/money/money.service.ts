import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { requireDate, requireRange, requiredText } from '../planner/dates.js'
import { planSeries } from '../recurrence/recurrence.js'
import { SeriesService } from '../recurrence/series.service.js'
import type { MoneyRange, WriteBudget, WriteMoney } from './money.dto.js'
import { MONEY_LIST_LIMIT, MoneyRepository } from './money.repository.js'
import type { MoneyEntry, MoneyFields, MoneyPeriod, MoneyRecord } from './money.types.js'

function publicEntry(record: MoneyRecord, date = record.date): MoneyEntry {
  const { id, title, category, source, currency, amountMinor, kind, retired, automaticPayment } =
    record
  return {
    id,
    title,
    category,
    source,
    date,
    currency,
    amountMinor: String(amountMinor),
    kind,
    automaticPayment,
    paid: false,
    recurring: Boolean(record.seriesId),
    editable: !retired,
  }
}

@Injectable()
export class MoneyService {
  constructor(
    private readonly repository: MoneyRepository,
    private readonly series: SeriesService,
  ) {}

  private async requireEntry(userId: string, id: string): Promise<MoneyRecord> {
    const row = await this.repository.find(userId, id)
    if (!row) throw new NotFoundException('Money entry not found')
    return row
  }

  async entry(userId: string, id: string): Promise<MoneyEntry> {
    const record = await this.requireEntry(userId, id)
    const repeat = record.seriesId ? await this.series.repeat(record.seriesId) : null
    return { ...publicEntry(record), repeat }
  }

  async save(userId: string, input: WriteMoney, id?: string): Promise<void> {
    const date = requireDate(input.date)
    const title = requiredText(input.title)
    const amountMinor = BigInt(input.amountMinor)
    if (amountMinor === 0n) throw new BadRequestException('Enter a positive amount')
    if (input.source?.trim() && input.kind !== 'income')
      throw new BadRequestException('Only income has a source')
    if (input.automaticPayment && input.kind !== 'bill')
      throw new BadRequestException('Only bills can have an automatic payment designation')
    if (input.repeat && input.kind === 'expense')
      throw new BadRequestException('Expenses cannot repeat')
    if (input.kind === 'income' && input.repeat?.frequency === 'daily')
      throw new BadRequestException('Choose weekly or monthly income')
    const plan =
      input.repeat && input.repeat.frequency !== 'once' ? planSeries(date, input.repeat) : null
    await this.repository.atomically(async () => {
      if (id && !(await this.repository.lockEntry(userId, id)))
        throw new NotFoundException('Money entry not found')
      const current = id ? await this.requireEntry(userId, id) : null
      if (current?.retired) throw new ConflictException('This schedule has ended')
      if (current && current.kind !== input.kind)
        throw new BadRequestException('The entry type cannot be changed')
      let seriesId = current?.seriesId ?? null
      if (seriesId && current) {
        const effectiveOn = current.date < date ? current.date : date
        await this.series.revise(
          seriesId,
          effectiveOn,
          plan ?? planSeries(date, { frequency: 'once' }),
        )
      } else if (plan) {
        seriesId = await this.series.create(userId, plan)
        if (current?.kind === 'income') {
          const { id, title, category, source, date, currency, amountMinor } = current
          await this.repository.savePayment(id, {
            title,
            category,
            source,
            date,
            currency,
            amountMinor,
          })
        }
      }
      const record = {
        title,
        amountMinor,
        date,
        seriesId,
        category: input.category?.trim() || null,
        source:
          input.source === undefined ? (current?.source ?? null) : input.source?.trim() || null,
        kind: input.kind,
        automaticPayment: input.automaticPayment ?? current?.automaticPayment ?? false,
        currency: input.currency,
      }
      if (id) await this.repository.replace(userId, id, record)
      else await this.repository.create(userId, record)
    })
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.repository.atomically(async () => {
      if (!(await this.repository.lockEntry(userId, id)))
        throw new NotFoundException('Money entry not found')
      const record = await this.requireEntry(userId, id)
      if (record.seriesId || (await this.repository.hasPayments(id))) {
        await this.repository.retire(userId, id)
      } else {
        await this.repository.remove(userId, id)
      }
    })
  }

  async payment(userId: string, id: string, date: string, paid: boolean): Promise<void> {
    requireDate(date)
    await this.repository.atomically(async () => {
      if (!(await this.repository.lockEntry(userId, id)))
        throw new NotFoundException('Bill not found')
      const record = await this.requireEntry(userId, id)
      const canConfirm = record.kind === 'bill' || (record.kind === 'income' && record.seriesId)
      if (!canConfirm) throw new NotFoundException('Scheduled payment not found')
      if (!paid) return this.repository.removePayment(id, date)
      if (record.retired) throw new ConflictException('This schedule has ended')
      if (record.seriesId) await this.series.requireOccurrence(record.seriesId, date)
      else if (record.date !== date) throw new NotFoundException('Bill occurrence not found')
      const { title, category, source, currency, amountMinor } = record
      const snapshot: MoneyFields<bigint> = { date, title, category, source, currency, amountMinor }
      await this.repository.savePayment(id, snapshot)
    })
  }

  budget(userId: string, input: WriteBudget): Promise<void> {
    requireDate(input.month + '-01')
    return this.repository.budget(userId, input.month, input.currency, BigInt(input.amountMinor))
  }

  async commitments(
    userId: string,
    from: string,
    to: string,
  ): Promise<{ items: MoneyEntry[]; truncated: boolean }> {
    requireRange(from, to)
    const { schedules, payments } = await this.repository.commitments(userId, from, to)
    const paid = new Set(payments.map(({ entryId, date }) => entryId + ':' + date))
    const recurring = new Map(
      schedules.flatMap((entry) => (entry.seriesId ? [[entry.seriesId, entry] as const] : [])),
    )
    const occurrences = await this.series.occurrences([...recurring.keys()], from, to)
    const expected = schedules.filter((entry) => !entry.seriesId).map((entry) => publicEntry(entry))
    for (const { seriesId, date, state } of occurrences) {
      const entry = recurring.get(seriesId)
      if (entry && state !== 'skipped') expected.push(publicEntry(entry, date))
    }
    const items = [
      ...expected.filter(({ id, date }) => !paid.has(id + ':' + date)),
      ...payments.map(({ entryId, entry, amountMinor, ...snapshot }): MoneyEntry => ({
        ...snapshot,
        id: entryId,
        amountMinor: String(amountMinor),
        kind: 'bill',
        automaticPayment: entry.automaticPayment,
        paid: true,
        recurring: Boolean(entry.seriesId),
        editable: !entry.retired,
      })),
    ].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    return {
      items: items.slice(0, 300),
      truncated: items.length > 300 || schedules.length > 300 || payments.length > 300,
    }
  }

  async period(userId: string, { from, to, month }: MoneyRange): Promise<MoneyPeriod> {
    requireRange(from, to)
    if (month) requireDate(month + '-01')
    const [records, spending] = await Promise.all([
      this.repository.period(userId, from, to, month),
      this.repository.spending(userId, from, to),
    ])
    const recurring = new Map(
      records.schedules.flatMap((row) => (row.seriesId ? [[row.seriesId, row]] : [])),
    )
    const [occurrences, confirmed] = await Promise.all([
      this.series.occurrences([...recurring.keys()], from, to),
      records.schedules.length
        ? this.repository.confirmedDates(
            userId,
            records.schedules.map(({ id }) => id),
            from,
            to,
          )
        : [],
    ])
    const scheduled = records.schedules
      .filter((row) => !row.seriesId)
      .map((row) => publicEntry(row))
    for (const { seriesId, date } of occurrences) {
      const schedule = recurring.get(seriesId)
      if (schedule) scheduled.push(publicEntry(schedule, date))
    }
    const paidKeys = new Set(confirmed.map((record) => record.entryId + ':' + record.date))
    const paid: MoneyEntry[] = records.payments.map(
      ({ entryId, amountMinor, entry, ...fields }) => ({
        ...fields,
        id: entryId,
        amountMinor: String(amountMinor),
        kind: entry.kind,
        automaticPayment: entry.automaticPayment,
        paid: true,
        recurring: entry.kind === 'income',
        editable: !entry.retired,
      }),
    )
    const entries = [
      ...records.transactions.map((row) => publicEntry(row)),
      ...paid,
      ...scheduled.filter((row) => !paidKeys.has(row.id + ':' + row.date)),
    ].sort((left, right) => left.date.localeCompare(right.date) || left.id.localeCompare(right.id))

    const currencies = new Map<string, { income: bigint; spent: bigint; budget: bigint | null }>()
    function total(currency: string) {
      const current = currencies.get(currency) ?? { income: 0n, spent: 0n, budget: null }
      currencies.set(currency, current)
      return current
    }
    for (const { currency, kind, amount } of records.transactionTotals) {
      if (kind === 'income') total(currency).income += amount
      else total(currency).spent += amount
    }
    for (const { kind, currency, amount } of records.paymentTotals) {
      if (kind === 'income') total(currency).income += amount
      else total(currency).spent += amount
    }
    for (const { currency, amountMinor } of records.budgets) total(currency).budget = amountMinor
    return {
      entries: entries.slice(0, MONEY_LIST_LIMIT),
      spending,
      totals: [...currencies]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([currency, totals]) => ({
          currency,
          incomeMinor: String(totals.income),
          spentMinor: String(totals.spent),
          budgetMinor: totals.budget === null ? null : String(totals.budget),
        })),
      truncated: entries.length > MONEY_LIST_LIMIT || records.schedules.length > MONEY_LIST_LIMIT,
    }
  }
}
