import { useState } from 'react'
import type { FormEvent } from 'react'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { readRepeat, RecurrenceFields } from '../../shared/planner/recurrence-fields'
import { Modal } from '../../shared/ui/planner-ui'
import { amountForInput, spendingCategories, spendingColor, toMinorUnits } from './money-api'
import type { MoneyEntry, MoneyKind } from './money-api'

const currencies = Intl.supportedValuesOf('currency')
export type MoneyDraft = { kind: MoneyKind; date: string; id?: string }

export function MoneyEditor({
  draft,
  currency,
  close,
}: {
  draft: MoneyDraft
  currency: string
  close: () => void
}) {
  const path = '/money/entries' + (draft.id ? '/' + draft.id : '')
  const entry = usePlannerQuery<MoneyEntry>('money', path, Boolean(draft.id))
  const title =
    (draft.id ? 'Edit ' : 'Add ') + (draft.kind === 'bill' ? 'bill or subscription' : draft.kind)
  return (
    <Modal title={title} onClose={close} className="quick-editor">
      {entry.isPending && draft.id ? (
        <Loading label="Loading entry…" />
      ) : entry.error && !entry.data && draft.id ? (
        <RequestFailure error={entry.error} retry={() => void entry.refetch()} />
      ) : (
        <MoneyForm draft={draft} path={path} entry={entry.data} currency={currency} close={close} />
      )}
    </Modal>
  )
}

function MoneyForm({
  draft,
  path,
  entry,
  currency,
  close,
}: {
  draft: MoneyDraft
  path: string
  entry?: MoneyEntry
  currency: string
  close: () => void
}) {
  const save = usePlannerWrite('money')
  const [invalid, setInvalid] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const initialCurrency = entry?.currency ?? currency
  const [entryCurrency, setEntryCurrency] = useState(initialCurrency)
  const income = draft.kind === 'income'
  const previousCategory = entry?.category
  const categories: string[] = [...spendingCategories]
  if (previousCategory && !categories.includes(previousCategory)) categories.push(previousCategory)
  const amountCurrency =
    new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: entryCurrency,
      currencyDisplay: 'narrowSymbol',
    })
      .formatToParts(0)
      .find(({ type }) => type === 'currency')?.value ?? entryCurrency
  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (save.isPending) return
    const form = new FormData(event.currentTarget)
    const read = (key: string) => String(form.get(key) ?? '').trim()
    const amountMinor = toMinorUnits(read('amount'), entryCurrency)
    if (!amountMinor || amountMinor === '0') return setInvalid(true)
    setInvalid(false)
    const repeat = readRepeat(form)
    save.mutate(
      {
        path,
        method: entry ? 'PUT' : 'POST',
        body: {
          kind: draft.kind,
          title: read('title'),
          category: income ? (entry?.category ?? null) : read('category') || null,
          ...(income ? { source: read('source') || null } : {}),
          ...(draft.kind === 'bill' ? { automaticPayment: form.has('automaticPayment') } : {}),
          date: read('date'),
          currency: entryCurrency,
          amountMinor,
          repeat: income
            ? (entry?.repeat ?? null)
            : draft.kind === 'bill' && repeat.frequency !== 'once'
              ? repeat
              : null,
        },
      },
      { onSuccess: close },
    )
  }
  return (
    <form className="form" onSubmit={submit}>
      <fieldset className="form" disabled={save.isPending}>
        <label>
          Name
          <input
            name="title"
            autoFocus
            required
            maxLength={120}
            placeholder={'Enter ' + draft.kind + ' name'}
            defaultValue={entry?.title}
          />
        </label>
        <label className="quick-date">
          Date
          <input name="date" type="date" required defaultValue={entry?.date ?? draft.date} />
        </label>
        {income ? (
          <label>
            Source
            <input
              name="source"
              maxLength={120}
              placeholder="Employer, client, or other source"
              defaultValue={entry?.source ?? ''}
            />
          </label>
        ) : (
          <fieldset className="money-category-choices">
            <legend>Category</legend>
            <div className="money-category-options">
              {categories.map((category, index) => (
                <label key={category}>
                  <input
                    type="radio"
                    name="category"
                    value={category}
                    defaultChecked={previousCategory === category}
                  />
                  <span>
                    <i className="dot" style={{ background: spendingColor(category, index) }} />
                    {category}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {draft.kind === 'bill' && (
          <>
            <label className="module-check">
              <input
                name="automaticPayment"
                type="checkbox"
                defaultChecked={entry?.automaticPayment}
              />
              Automatic payment
            </label>
            <RecurrenceFields
              compact
              initial={entry?.repeat ?? (!entry ? { frequency: 'monthly' } : null)}
            />
          </>
        )}
        <label>
          <span>Amount ({amountCurrency})</span>
          <input
            name="amount"
            required
            inputMode="decimal"
            maxLength={20}
            defaultValue={entry && amountForInput(entry.amountMinor, initialCurrency)}
          />
        </label>
        {!income && (
          <details className="quick-options">
            <summary>Currency · {entryCurrency}</summary>
            <div className="form">
              <label>
                Currency
                <select
                  name="currency"
                  value={entryCurrency}
                  onChange={(event) => setEntryCurrency(event.target.value)}
                >
                  {currencies.map((code) => (
                    <option key={code}>{code}</option>
                  ))}
                </select>
              </label>
            </div>
          </details>
        )}
        {invalid && (
          <p role="alert">Enter a positive amount with valid decimal places for this currency.</p>
        )}
        <div className="form-actions">
          {entry && (
            <button
              type="button"
              className="pill danger"
              onClick={() => {
                if (!confirm) return setConfirm(true)
                save.mutate({ path, method: 'DELETE' }, { onSuccess: close })
              }}
            >
              {confirm ? 'Confirm deletion' : 'Delete entry'}
            </button>
          )}
          <button className="pill primary">
            {save.isPending
              ? 'Saving…'
              : entry
                ? 'Save changes'
                : 'Add ' + (draft.kind === 'bill' ? 'bill or subscription' : draft.kind)}
          </button>
        </div>
      </fieldset>
      {save.error && <ErrorNotice error={save.error} />}
    </form>
  )
}

export function BudgetEditor({
  month,
  currency,
  budget,
  close,
}: {
  month: string
  currency: string
  budget: string | null
  close: () => void
}) {
  const save = usePlannerWrite('money')
  const [invalid, setInvalid] = useState(false)
  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (save.isPending) return
    const amountMinor = toMinorUnits(
      String(new FormData(event.currentTarget).get('amount') ?? ''),
      currency,
    )
    if (amountMinor === null) return setInvalid(true)
    setInvalid(false)
    save.mutate(
      { path: '/money/budget', method: 'PUT', body: { month, currency, amountMinor } },
      { onSuccess: close },
    )
  }
  return (
    <Modal title={'Monthly budget · ' + currency} onClose={close} className="quick-editor">
      <form className="form" onSubmit={submit}>
        <fieldset className="form" disabled={save.isPending}>
          <label>
            Budget amount
            <input
              name="amount"
              required
              autoFocus
              inputMode="decimal"
              maxLength={20}
              defaultValue={budget === null ? '' : amountForInput(budget, currency)}
            />
          </label>
          {invalid && <p role="alert">Enter a budget with valid decimal places for {currency}.</p>}
          <div className="form-actions">
            <button className="pill primary">Save budget</button>
          </div>
        </fieldset>
        {save.error && <ErrorNotice error={save.error} />}
      </form>
    </Modal>
  )
}
