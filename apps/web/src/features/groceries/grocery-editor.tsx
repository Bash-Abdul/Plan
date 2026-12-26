import { useState } from 'react'
import type { FormEvent } from 'react'
import { ErrorNotice } from '../../app/feedback'
import { usePlannerWrite } from '../../shared/api/planner-queries'
import { Modal } from '../../shared/ui/planner-ui'
import type { GroceryItem, Meal, ShoppingList } from './grocery-api'

export type GroceryDraft =
  | { kind: 'list'; list?: ShoppingList; copy?: boolean }
  | { kind: 'item'; list: ShoppingList; item?: GroceryItem }
  | { kind: 'meal'; meal?: Meal; date: string | null; copy?: boolean }

function endpoint(draft: GroceryDraft): string {
  if (draft.kind === 'list')
    return (
      '/groceries/lists' + (draft.list ? '/' + draft.list.id : '') + (draft.copy ? '/copy' : '')
    )
  if (draft.kind === 'item')
    return '/groceries/lists/' + draft.list.id + '/items' + (draft.item ? '/' + draft.item.id : '')
  return '/groceries/meals' + (draft.meal && !draft.copy ? '/' + draft.meal.id : '')
}

export function GroceryEditor({ draft, close }: { draft: GroceryDraft; close: () => void }) {
  const operation = usePlannerWrite('groceries')
  const [confirm, setConfirm] = useState(false)
  const record =
    draft.kind === 'list' ? draft.list : draft.kind === 'item' ? draft.item : draft.meal
  const copy = draft.kind !== 'item' && draft.copy
  const editing = Boolean(record && !copy)
  const name = draft.kind === 'list' ? 'shopping list' : draft.kind === 'meal' ? 'meal' : 'item'
  const path = endpoint(draft)

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (operation.isPending) return
    const form = new FormData(event.currentTarget)
    const value = (key: string) => String(form.get(key) ?? '').trim()
    const body = {
      title: value('title'),
      ...(draft.kind === 'item'
        ? {
            quantity: value('quantity') || null,
            unit: value('unit') || null,
            category: value('category') || null,
          }
        : {}),
      ...(draft.kind === 'list' ? { scheduledDate: value('scheduledDate') || null } : {}),
      ...(draft.kind === 'meal' ? { date: value('date') || null, slot: value('slot') } : {}),
    }
    operation.mutate({ path, method: editing ? 'PUT' : 'POST', body }, { onSuccess: close })
  }

  return (
    <Modal
      title={(editing ? 'Edit ' : copy && draft.kind === 'list' ? 'Copy ' : 'Add ') + name}
      onClose={close}
    >
      <form className="form" onSubmit={submit}>
        <fieldset className="form" disabled={operation.isPending}>
          <label>
            Name
            <input
              name="title"
              autoFocus
              required
              maxLength={120}
              defaultValue={copy && draft.kind === 'list' ? record?.title + ' copy' : record?.title}
            />
          </label>
          {draft.kind === 'list' && (
            <label>
              Shopping date (optional)
              <input
                type="date"
                name="scheduledDate"
                defaultValue={draft.copy ? '' : (draft.list?.scheduledDate ?? '')}
              />
            </label>
          )}
          {draft.kind === 'item' && (
            <>
              <div className="fields">
                <label>
                  Quantity <QuantityInput quantity={draft.item?.quantity} />
                </label>
                <label>
                  Unit (optional){' '}
                  <input name="unit" maxLength={30} defaultValue={draft.item?.unit ?? ''} />
                </label>
              </div>
              <label>
                Category (optional){' '}
                <input name="category" maxLength={60} defaultValue={draft.item?.category ?? ''} />
              </label>
            </>
          )}
          {draft.kind === 'meal' && (
            <>
              <label>
                Meal or time of day
                <input name="slot" maxLength={50} required defaultValue={draft.meal?.slot ?? ''} />
              </label>
              {draft.date !== null && (
                <label>
                  Date
                  <input type="date" name="date" required defaultValue={draft.date} />
                </label>
              )}
            </>
          )}
          <div className="form-actions">
            {editing && (
              <button
                type="button"
                className="pill danger"
                onClick={() => {
                  if (!confirm) return setConfirm(true)
                  operation.mutate({ path, method: 'DELETE' }, { onSuccess: close })
                }}
              >
                {confirm ? 'Confirm deletion' : 'Delete ' + name}
              </button>
            )}
            <button className="pill primary">
              {operation.isPending ? 'Saving…' : 'Save ' + name}
            </button>
          </div>
        </fieldset>
        {operation.error && <ErrorNotice error={operation.error} />}
      </form>
    </Modal>
  )
}

export function QuantityInput({ quantity }: { quantity?: string | null }) {
  return (
    <input
      name="quantity"
      aria-label="Quantity"
      inputMode="decimal"
      placeholder="Qty"
      pattern="(?:0|[1-9][0-9]{0,6})(?:\.[0-9]{1,3})?"
      defaultValue={quantity ?? ''}
    />
  )
}
