import { Ellipsis, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import type { FormEvent, ReactNode } from 'react'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { asDate, fmt, short } from '../../shared/planner/model'
import { datesInWeek, PlannerWeek, usePlannerDate } from '../../shared/planner/planner-date'
import { Add, Card, Empty, Toggle } from '../../shared/ui/planner-ui'
import type { ShoppingListSummary, ShoppingListDetail, WeeklyMeals } from './grocery-api'
import { GroceryEditor, QuantityInput } from './grocery-editor'
import type { GroceryDraft } from './grocery-editor'

export function Groceries() {
  const date = usePlannerDate()
  const [params] = useSearchParams()
  const [selected, select] = useState<string>(() => params.get('list') ?? '')
  const [editor, edit] = useState<GroceryDraft>()
  const [copied, setCopied] = useState(false)
  const lists = usePlannerQuery<ShoppingListSummary[]>('groceries', '/groceries/lists')
  const active = lists.data?.find((list) => list.id === selected) ?? lists.data?.[0]
  const path = '/groceries/lists/' + active?.id
  const detail = usePlannerQuery<ShoppingListDetail>('groceries', path, Boolean(active))
  const days = datesInWeek(date.day, date.firstDay)
  const meals = usePlannerQuery<WeeklyMeals>('groceries', '/groceries/meals?from=' + days[0])
  const save = usePlannerWrite('groceries')

  function addItem(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (save.isPending) return
    const element = event.currentTarget
    const form = new FormData(element)
    const value = (key: string) => String(form.get(key) ?? '').trim()
    save.mutate(
      {
        path: path + '/items',
        method: 'POST',
        body: {
          title: value('title'),
          quantity: value('quantity') || null,
        },
      },
      { onSuccess: () => element.reset() },
    )
  }

  function reorder(index: number, direction: -1 | 1): void {
    const from = detail.data?.items
    if (!from || save.isPending) return
    const itemIds = from.map(({ id }) => id)
    const target = index + direction
    if (target < 0 || target >= itemIds.length) return
    ;[itemIds[index], itemIds[target]] = [itemIds[target], itemIds[index]]
    save.mutate({ path: path + '/items/order', method: 'PUT', body: { itemIds } })
  }

  return (
    <>
      <div className="pagehead">
        <h1>Groceries</h1>
      </div>
      {save.error && <ErrorNotice error={save.error} />}
      {lists.isPending ? (
        <Loading label="Loading shopping lists…" />
      ) : !lists.data ? (
        <RequestFailure error={lists.error} retry={() => void lists.refetch()} />
      ) : (
        <div className="split reverse pantry-layout">
          <Card
            className="grocery-card"
            title="Shopping lists"
            action={<Add label="Add shopping list" onClick={() => edit({ kind: 'list' })} />}
          >
            {lists.data.map((list) => (
              <button
                type="button"
                key={list.id}
                className={'grocery-list-picker pill ' + (active?.id === list.id ? 'active' : '')}
                aria-pressed={active?.id === list.id}
                onClick={() => select(list.id)}
              >
                <span>{list.title}</span>
                <small>
                  {list.purchased}/{list.total}
                </small>
              </button>
            ))}
            {lists.data.length === 0 && <Empty>No shopping lists yet.</Empty>}
          </Card>
          <Card
            className="grocery-card"
            title={active?.title ?? 'Shopping list'}
            action={
              active && (
                <GroceryActions label={'Options for ' + active.title}>
                  <button type="button" onClick={() => edit({ kind: 'list', list: active })}>
                    Edit list
                  </button>
                  <button
                    type="button"
                    onClick={() => edit({ kind: 'list', list: active, copy: true })}
                  >
                    Copy list
                  </button>
                </GroceryActions>
              )
            }
          >
            {!active ? (
              <Empty>Create a shopping list to get started.</Empty>
            ) : detail.isPending ? (
              <Loading label="Loading items…" />
            ) : !detail.data ? (
              <RequestFailure error={detail.error} retry={() => void detail.refetch()} />
            ) : (
              <>
                <form className="grocery-quick-form" onSubmit={addItem}>
                  <fieldset disabled={save.isPending}>
                    <input
                      name="title"
                      aria-label="Grocery item"
                      required
                      maxLength={120}
                      placeholder="Add an item"
                    />
                    <QuantityInput />
                    <button className="round primary" aria-label="Add item" title="Add item">
                      <Plus size={17} />
                    </button>
                  </fieldset>
                </form>
                <fieldset disabled={save.isPending}>
                  {detail.data.items.map((item, index, items) => (
                    <div key={item.id} className="row grocery-item" data-purchased={item.purchased}>
                      <Toggle
                        value={item.purchased}
                        label={'Purchase ' + item.title}
                        onClick={() =>
                          save.mutate({
                            path: path + '/items/' + item.id + '/purchase',
                            method: 'PATCH',
                            body: { purchased: !item.purchased },
                          })
                        }
                      />
                      <span className="row-title">{item.title}</span>
                      {item.quantity && <small className="grocery-quantity">{item.quantity}</small>}
                      <GroceryActions label={'Options for ' + item.title}>
                        <button
                          type="button"
                          onClick={() => edit({ kind: 'item', list: active, item })}
                        >
                          Edit item
                        </button>
                        <button type="button" disabled={!index} onClick={() => reorder(index, -1)}>
                          Move up
                        </button>
                        <button
                          type="button"
                          disabled={index === items.length - 1}
                          onClick={() => reorder(index, 1)}
                        >
                          Move down
                        </button>
                      </GroceryActions>
                    </div>
                  ))}
                </fieldset>
                {detail.data.items.length === 0 && <Empty>Your list is empty.</Empty>}
              </>
            )}
          </Card>
        </div>
      )}
      <Card
        title="Meals this week"
        className="section-gap planner-surface"
        action={
          <button
            type="button"
            className="pill"
            disabled={save.isPending}
            onClick={() => {
              setCopied(false)
              save.mutate(
                { path: '/groceries/meals/copy-week', method: 'POST', body: { from: days[0] } },
                { onSuccess: () => setCopied(true) },
              )
            }}
          >
            Copy last week
          </button>
        }
      >
        <PlannerWeek
          {...date}
          setDay={(day) => {
            setCopied(false)
            date.setDay(day)
          }}
        />
        {meals.isPending ? (
          <Loading label="Loading meal plans…" />
        ) : !meals.data ? (
          <RequestFailure error={meals.error} retry={() => void meals.refetch()} />
        ) : (
          <div className="meals">
            {days.map((day) => (
              <section key={day} className={day === date.day ? 'current' : ''}>
                <h3>
                  {fmt(day, { weekday: 'short' })} <small>{asDate(day).getDate()}</small>
                </h3>
                {meals.data.planned
                  .filter((meal) => meal.date === day)
                  .map((meal) => (
                    <button
                      type="button"
                      className="meal"
                      key={meal.id}
                      onClick={() => edit({ kind: 'meal', date: day, meal })}
                    >
                      <small>{meal.slot}</small>
                      {meal.title}
                    </button>
                  ))}
                <button
                  type="button"
                  className="pill"
                  aria-label={'Add meal on ' + short(day)}
                  onClick={() => edit({ kind: 'meal', date: day })}
                >
                  + Meal
                </button>
              </section>
            ))}
          </div>
        )}
        {copied && <p role="status">Last week’s meals checked for new copies.</p>}
      </Card>
      <Card
        title="Saved meals"
        className="section-gap planner-surface"
        action={<Add label="Save a meal" onClick={() => edit({ kind: 'meal', date: null })} />}
      >
        {meals.data && !meals.data.saved.length && <Empty>No saved meals yet.</Empty>}
        {meals.data?.saved.map((meal) => (
          <div key={meal.id} className="row">
            <span className="row-title">
              {meal.title}
              <small>{meal.slot}</small>
            </span>
            <button
              type="button"
              className="edit"
              aria-label={'Edit ' + meal.title}
              onClick={() => edit({ kind: 'meal', date: null, meal })}
            >
              <Pencil size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="pill"
              onClick={() => edit({ kind: 'meal', date: date.day, meal, copy: true })}
            >
              Plan meal
            </button>
          </div>
        ))}
      </Card>
      {editor && <GroceryEditor draft={editor} close={() => edit(undefined)} />}
    </>
  )
}

function GroceryActions({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details
      className="grocery-actions"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && event.currentTarget.open) {
          event.currentTarget.open = false
          event.currentTarget.querySelector('summary')?.focus()
        }
      }}
      onClick={(event) => {
        if (event.target instanceof HTMLButtonElement && !event.target.disabled) {
          event.currentTarget.open = false
          event.currentTarget.querySelector('summary')?.focus()
        }
      }}
    >
      <summary className="round" aria-label={label} title={label}>
        <Ellipsis size={19} aria-hidden="true" />
      </summary>
      <div className="grocery-action-panel">{children}</div>
    </details>
  )
}
