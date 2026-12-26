import { Pencil, Plus, Wallet } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { asDate, dateKey, shift } from '../../shared/planner/model'
import {
  datesInWeek,
  usePlannerDate,
  usePlannerRecordLink,
} from '../../shared/planner/planner-date'
import { Add, Card, DateBar, Empty, Segment, Toggle } from '../../shared/ui/planner-ui'
import { useWorkspace } from '../workspace/workspace-context'
import { financeView, formatMoney, spendingColor } from './money-api'
import type { CurrencyTotal, MoneyEntry, MoneyKind, MoneyPeriod } from './money-api'
import { BudgetEditor, MoneyEditor } from './money-editor'
import type { MoneyDraft } from './money-editor'

const sections: { kind: MoneyKind; title: string; action: string }[] = [
  { kind: 'expense', title: 'Spending', action: 'Add expense' },
  { kind: 'bill', title: 'Bills & subscriptions', action: 'Add bill' },
  { kind: 'income', title: 'Income', action: 'Add income' },
]

function monthStart(date: string, offset: number): string {
  const first = asDate(date.slice(0, 7) + '-01')
  first.setMonth(first.getMonth() + offset)
  return dateKey(first)
}

export function Money() {
  const {
    preferences: { currency, locale },
  } = useWorkspace()
  const { day, today, setDay, firstDay } = usePlannerDate()
  const link = usePlannerRecordLink()
  const [params, setParams] = useSearchParams()
  const section = financeView(params)
  const add = params.get('add')
  const quick = add === 'expense' || add === 'bill' || add === 'income' ? add : undefined
  const [view, setView] = useState<'Month' | 'Week'>('Month')
  const [draft, setDraft] = useState<MoneyDraft>()
  const [budgetDraft, setBudgetDraft] = useState<CurrencyTotal>()
  const monthly = view === 'Month' || section === 'budgets'
  const week = datesInWeek(day, firstDay)
  const from = monthly ? monthStart(day, 0) : week[0]
  const to = monthly ? monthStart(day, 1) : shift(from, 7)
  const month = from.slice(0, 7)
  const query = usePlannerQuery<MoneyPeriod>(
    'money',
    '/money?from=' + from + '&to=' + to + (monthly ? '&month=' + month : ''),
  )
  const write = usePlannerWrite('money')
  const activeDraft =
    draft ??
    (quick ? { kind: quick, date: day } : undefined) ??
    (link.recordId ? { kind: 'bill' as const, id: link.recordId, date: day } : undefined)
  const localDate = (date: string, options: Intl.DateTimeFormatOptions) =>
    asDate(date).toLocaleDateString(locale, options)
  const short = (date: string) => localDate(date, { day: 'numeric', month: 'short' })
  const format = (amount: string, code: string) => formatMoney(amount, code, locale)
  const data = query.data
  const totals = data?.totals ?? []
  const preferred = totals.find((total) => total.currency === currency) ?? {
    currency,
    incomeMinor: '0',
    spentMinor: '0',
    budgetMinor: null,
  }
  const currencyTotals = [preferred, ...totals.filter((total) => total.currency !== currency)]
  function payment(entry: MoneyEntry): void {
    if (write.isPending) return
    const path = '/money/entries/' + entry.id + '/payment'
    write.mutate(
      entry.paid
        ? { path: path + '/' + entry.date, method: 'DELETE' }
        : { path, method: 'PUT', body: { date: entry.date } },
    )
  }
  return (
    <>
      <div className="life-area-hero finance-area-hero">
        <div className="life-heading">
          <span className="life-area-icon">
            <Wallet size={24} aria-hidden="true" />
          </span>
          <div>
            <h1>
              {section === 'transactions'
                ? 'Transactions'
                : section === 'bills'
                  ? 'Bills and subscriptions'
                  : section === 'budgets'
                    ? 'Budgets'
                    : 'Finances'}
            </h1>
            <p>Track spending, income and what’s due.</p>
          </div>
        </div>
        {section !== 'budgets' && (
          <Segment values={['Month', 'Week']} value={view} onChange={setView} />
        )}
      </div>
      <DateBar
        label={
          monthly
            ? localDate(day, { month: 'long', year: 'numeric' })
            : short(from) + ' – ' + short(week[6])
        }
        previous={() => setDay(monthly ? monthStart(day, -1) : shift(day, -7))}
        next={() => setDay(monthly ? monthStart(day, 1) : shift(day, 7))}
        reset={() => setDay(today)}
      />
      {query.isPending ? (
        <Loading label="Loading money…" />
      ) : !data ? (
        <RequestFailure error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          {query.error && <ErrorNotice error={query.error} />}
          {write.error && <ErrorNotice error={write.error} />}
          {(section === 'overview' || section === 'budgets') && (
            <Card className="life-work-panel money-card">
              <div className="money-summaries">
                {currencyTotals.map((total) => {
                  const categories = data.spending.filter(
                    (category) => category.currency === total.currency,
                  )
                  const spent = BigInt(total.spentMinor)
                  const topCategory = categories.find((category) => !category.grouped)
                  const share = (amount: string) =>
                    String((BigInt(amount) * 100n + spent / 2n) / spent) + '%'
                  return (
                    <div className="money-summary" key={total.currency}>
                      <div>
                        <small>
                          {total.budgetMinor === null ? 'Spending' : 'Remaining budget'} ·{' '}
                          {total.currency}
                        </small>
                        <div className="hero-score">
                          {format(
                            total.budgetMinor === null
                              ? total.spentMinor
                              : String(BigInt(total.budgetMinor) - BigInt(total.spentMinor)),
                            total.currency,
                          )}
                        </div>
                        <p className="meta">
                          Income {format(total.incomeMinor, total.currency)} · Spent{' '}
                          {format(total.spentMinor, total.currency)}
                        </p>
                      </div>
                      <div>
                        {monthly && (
                          <div className="money-budget-line">
                            <small>Monthly budget</small>
                            <button
                              className="pill"
                              type="button"
                              onClick={() => setBudgetDraft(total)}
                              aria-label={
                                (total.budgetMinor === null ? 'Set ' : 'Edit ') +
                                total.currency +
                                ' budget'
                              }
                            >
                              {total.budgetMinor === null
                                ? 'Set ' + total.currency + ' budget'
                                : format(total.budgetMinor, total.currency)}
                            </button>
                          </div>
                        )}
                        {categories.length > 0 && spent > 0n && (
                          <>
                            {topCategory && (
                              <p className="money-top-category">
                                <span
                                  className="dot"
                                  style={{ background: spendingColor(topCategory.category, 0) }}
                                />
                                <span>
                                  Most spent on{' '}
                                  <strong>{topCategory.category ?? 'Uncategorised'}</strong>
                                </span>
                                <strong>{share(topCategory.amountMinor)}</strong>
                              </p>
                            )}
                            <div className="money-bar" aria-hidden="true">
                              {categories.map(({ category, grouped, amountMinor }, index) => (
                                <span
                                  key={String(grouped) + ':' + (category ?? '')}
                                  style={{
                                    flex: Number((BigInt(amountMinor) * 10000n) / spent),
                                    background: spendingColor(category, index),
                                  }}
                                />
                              ))}
                            </div>
                            <ul
                              className="money-legend"
                              aria-label={'Spending by category in ' + total.currency}
                            >
                              {categories.map(({ category, grouped, amountMinor }, index) => (
                                <li key={String(grouped) + ':' + (category ?? '')}>
                                  <i
                                    className="dot"
                                    style={{ background: spendingColor(category, index) }}
                                  />
                                  <span>
                                    {grouped ? 'Other categories' : (category ?? 'Uncategorised')}
                                  </span>
                                  <span>
                                    {format(amountMinor, total.currency)} · {share(amountMinor)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>
          )}
          {data.truncated && (
            <p className="meta">Showing the first 100 entries. Totals cover the whole period.</p>
          )}
          {section === 'overview' &&
            sections.some(({ kind }) => !data.entries.some((entry) => entry.kind === kind)) && (
              <div className="life-heading-actions money-overview-actions section-gap">
                {sections
                  .filter(({ kind }) => !data.entries.some((entry) => entry.kind === kind))
                  .map(({ kind, action }) => (
                    <button
                      className="pill"
                      type="button"
                      key={kind}
                      onClick={() => setDraft({ kind, date: day })}
                    >
                      <Plus size={15} aria-hidden="true" /> {action}
                    </button>
                  ))}
              </div>
            )}
          <div className={section !== 'bills' ? 'life-finance-grid section-gap' : 'section-gap'}>
            {sections
              .filter(
                ({ kind }) =>
                  section === 'overview' ||
                  (section === 'bills' && kind === 'bill') ||
                  (section === 'transactions' && kind !== 'bill'),
              )
              .map(({ kind, title, action }) => {
                const entries = data.entries.filter((entry) => entry.kind === kind)
                if (section === 'overview' && !entries.length) return null
                return (
                  <Card
                    key={kind}
                    title={title}
                    className="life-work-panel money-card"
                    action={<Add label={action} onClick={() => setDraft({ kind, date: day })} />}
                  >
                    {!entries.length && <Empty>No entries in this period.</Empty>}
                    {entries.map((entry) => (
                      <div className="row" key={entry.id + ':' + entry.date}>
                        {(kind === 'bill' || (kind === 'income' && entry.recurring)) && (
                          <fieldset disabled={write.isPending}>
                            <Toggle
                              value={entry.paid}
                              label={
                                entry.paid
                                  ? 'Reopen ' + entry.title
                                  : 'Mark ' +
                                    entry.title +
                                    (kind === 'income' ? ' received' : ' paid')
                              }
                              onClick={() => payment(entry)}
                            />
                          </fieldset>
                        )}
                        <span className="row-title">
                          {entry.title}
                          {kind === 'bill' && !entry.paid && (
                            <small>
                              {entry.automaticPayment ? 'Automatic payment' : 'Manual payment'}
                            </small>
                          )}
                          {kind === 'income' && entry.recurring && !entry.paid && (
                            <small>Expected</small>
                          )}
                        </span>
                        <span className="meta">
                          {format(entry.amountMinor, entry.currency)} · {short(entry.date)}
                          {kind === 'income'
                            ? entry.source && ' · ' + entry.source
                            : entry.category && ' · ' + entry.category}
                        </span>
                        {entry.editable && (
                          <button
                            className="edit"
                            type="button"
                            aria-label={'Edit ' + entry.title}
                            onClick={() => setDraft({ id: entry.id, kind, date: entry.date })}
                          >
                            <Pencil size={15} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    ))}
                  </Card>
                )
              })}
          </div>
        </>
      )}
      {activeDraft && (
        <MoneyEditor
          draft={activeDraft}
          currency={currency}
          close={() => {
            setDraft(undefined)
            if (params.has('add')) {
              const next = new URLSearchParams(params)
              next.delete('add')
              setParams(next, { replace: true })
            } else link.clear()
          }}
        />
      )}
      {budgetDraft && (
        <BudgetEditor
          month={month}
          currency={budgetDraft.currency}
          budget={budgetDraft.budgetMinor}
          close={() => setBudgetDraft(undefined)}
        />
      )}
    </>
  )
}
