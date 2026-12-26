import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Droplet,
  Dumbbell,
  ListChecks,
  Plus,
  ShoppingBasket,
  SlidersHorizontal,
  Smile,
  Wallet,
  Zap,
} from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { asDate, dateKey, shift } from '../../shared/planner/model'
import { datesInWeek, usePlannerDate } from '../../shared/planner/planner-date'
import { Bar, Toggle } from '../../shared/ui/planner-ui'
import type { TrainingPeriod } from '../fitness/fitness-api'
import type { ShoppingListDetail, ShoppingListSummary, WeeklyMeals } from '../groceries/grocery-api'
import { formatMoney } from '../money/money-api'
import type { MoneyPeriod } from '../money/money-api'
import type { CheckIn } from '../self-care/check-ins'
import type { RulePage } from '../rules/rule-api'
import type { ModuleId, ModuleSetting } from '../workspace/workspace-api'
import { useWorkspace } from '../workspace/workspace-context'
import { LifePersonalisation } from './life-personalisation'
import { lifeHref, spaceTabs, spaces, useLifeSpaces } from './life-spaces'
import type { SpaceId } from './life-spaces'

type LifeDate = ReturnType<typeof usePlannerDate>
type LifeCapabilities = ReadonlySet<ModuleId>

export function LifeHeading({
  title,
  caption,
  action,
  level = 1,
}: {
  title: string
  caption?: string
  action?: ReactNode
  level?: 1 | 2
}): ReactElement {
  return (
    <div className="life-heading">
      <div>
        {level === 1 ? <h1>{title}</h1> : <h2>{title}</h2>}
        {caption && <p>{caption}</p>}
      </div>
      {action && <div className="life-heading-actions">{action}</div>}
    </div>
  )
}

export function WeekControls({ date }: { date: LifeDate }): ReactElement {
  const { preferences } = useWorkspace()
  const [first, , , , , , last] = datesInWeek(date.day, date.firstDay)
  const short = (value: string) =>
    asDate(value).toLocaleDateString(preferences.locale, { day: 'numeric', month: 'short' })
  return (
    <div className="life-inline life-week" role="group" aria-label="Change overview week">
      <button className="pill" type="button" onClick={() => date.setDay(date.today)}>
        <CalendarDays size={16} aria-hidden="true" /> This week
      </button>
      <button
        type="button"
        className="round"
        aria-label="Previous week"
        onClick={() => date.setDay(shift(date.day, -7))}
      >
        <ChevronLeft size={17} aria-hidden="true" />
      </button>
      <span>
        {short(first)} – {short(last)}
      </span>
      <button
        type="button"
        className="round"
        aria-label="Next week"
        onClick={() => date.setDay(shift(date.day, 7))}
      >
        <ChevronRight size={17} aria-hidden="true" />
      </button>
    </div>
  )
}

export function MyLife(): ReactElement {
  const date = usePlannerDate()
  const modules = useOutletContext<ModuleSetting[]>()
  const capabilities = new Set(
    modules.filter(({ enabled }) => enabled).map(({ moduleId }) => moduleId),
  )
  const { query, save } = useLifeSpaces()
  const [params, setParams] = useSearchParams()
  const manage = params.get('manage') === 'spaces'
  function setManage(open: boolean): void {
    const next = new URLSearchParams(params)
    if (open) next.set('manage', 'spaces')
    else next.delete('manage')
    setParams(next, { replace: true })
  }
  const visible = query.data?.visible ?? []
  const canLog = visible.includes('wellbeing') && capabilities.has('fitness')
  const canPlanMeal = visible.includes('home') && capabilities.has('groceries')
  const canAddExpense = visible.includes('finances') && capabilities.has('money')
  return (
    <div className="life-landing">
      <LifeHeading
        title="My Life"
        caption="Your spaces, goals and everyday essentials."
        action={
          <>
            <WeekControls date={date} />
            <button
              className="pill primary"
              type="button"
              disabled={!query.data}
              onClick={() => setManage(true)}
            >
              <SlidersHorizontal size={16} aria-hidden="true" /> Manage spaces
            </button>
          </>
        }
      />
      {query.isPending && <Loading label="Loading your spaces…" />}
      {query.error && <RequestFailure error={query.error} retry={() => void query.refetch()} />}
      {query.data && !visible.length && (
        <section className="life-empty">
          <h2>Make space for what matters</h2>
          <p>Add Wellbeing, Home or Finances whenever you need them.</p>
          <button className="pill primary" type="button" onClick={() => setManage(true)}>
            <Plus size={16} /> Browse spaces
          </button>
        </section>
      )}
      {visible.length > 0 && <LifeSnapshot visible={visible} date={date} enabled={capabilities} />}
      <div className="life-spaces-grid">
        {visible.map((id) => (
          <SpacePanel key={id} id={id} date={date.day} modules={modules}>
            {id === 'wellbeing' && <WellbeingOverview date={date} enabled={capabilities} />}
            {id === 'home' && <HomeOverview date={date} enabled={capabilities} />}
            {id === 'finances' && (
              <FinancesOverview date={date.day} enabled={capabilities.has('money')} />
            )}
          </SpacePanel>
        ))}
      </div>
      {(canLog || canPlanMeal || canAddExpense) && (
        <section className="life-quick" aria-label="Quick actions">
          <h2>
            <Zap size={21} /> Quick actions
          </h2>
          {canLog && (
            <Link to={lifeHref('/fitness', date.day, { add: 'log' })}>
              <Dumbbell size={16} /> Log workout
            </Link>
          )}
          {canPlanMeal && (
            <Link to={lifeHref('/groceries', date.day, { view: 'meals', add: 'meal' })}>
              <CalendarDays size={16} /> Plan a meal
            </Link>
          )}
          {canAddExpense && (
            <Link to={lifeHref('/money', date.day, { section: 'transactions', add: 'expense' })}>
              <CreditCard size={16} /> Add expense
            </Link>
          )}
        </section>
      )}
      {manage && query.data && (
        <LifePersonalisation
          visible={visible}
          modules={modules}
          save={(order) => save.mutate(order)}
          saving={save.isPending}
          error={save.error}
          close={() => setManage(false)}
        />
      )}
    </div>
  )
}

function SpacePanel({
  id,
  date,
  modules,
  children,
}: {
  id: SpaceId
  date: string
  modules: ModuleSetting[]
  children: ReactNode
}): ReactElement {
  const { name, caption, Icon } = spaces[id]
  const tabs = spaceTabs(id, modules, date)
  const compactLabels: Record<string, string> = {
    records: 'Records',
    shopping: 'Groceries',
    meals: 'Meals',
    upkeep: 'Upkeep',
    bills: 'Bills',
  }
  const shortcuts =
    id === 'finances' && tabs.length
      ? ['overview', 'bills', 'transactions', 'budgets'].flatMap((key) =>
          tabs.filter((tab) => tab.id === key),
        )
      : tabs
  return (
    <section className="life-space" data-space={id}>
      <Link className="life-space-title" to={lifeHref('/my-life/' + id, date)}>
        <Icon size={31} strokeWidth={1.45} aria-hidden="true" />
        <div>
          <h2>{name}</h2>
          <p>{caption}</p>
        </div>
        <ChevronRight size={19} aria-hidden="true" />
      </Link>
      <div className="life-space-body">
        {shortcuts.length > 0 && (
          <div className="life-section-tabs">
            {shortcuts.map((tab) => (
              <Link key={tab.id} className="life-text-link" to={tab.href}>
                {compactLabels[tab.id] ?? tab.label}
                {id !== 'finances' && <ArrowRight size={14} aria-hidden="true" />}
              </Link>
            ))}
          </div>
        )}
        {children}
      </div>
    </section>
  )
}

function LifeSnapshot({
  visible,
  date,
  enabled,
}: {
  visible: SpaceId[]
  date: LifeDate
  enabled: LifeCapabilities
}): ReactElement | null {
  const days = datesInWeek(date.day, date.firstDay)
  const training = usePlannerQuery<TrainingPeriod>(
    'fitness',
    '/fitness?' + new URLSearchParams({ from: days[0], to: shift(days[6], 1) }),
    visible.includes('wellbeing') && enabled.has('fitness'),
  )
  const groceries = usePlannerQuery<ShoppingListSummary[]>(
    'groceries',
    '/groceries/lists',
    visible.includes('home') && enabled.has('groceries'),
  )
  const activeLists =
    groceries.data?.filter(({ total, purchased }) => purchased < total).length ?? 0
  const logged = training.data?.stats.logged ?? 0
  const workouts = training.data?.stats.planned ?? 0
  if (!logged && !workouts && !activeLists) return null
  return (
    <section className="life-snapshot" aria-label="At a glance">
      {(logged > 0 || workouts > 0) && (
        <Link to={lifeHref('/fitness', date.day)}>
          <Dumbbell size={26} strokeWidth={1.5} />
          <span>
            <strong>{logged}</strong>
            <small>Workouts logged this week</small>
          </span>
        </Link>
      )}
      {activeLists > 0 && (
        <Link to={lifeHref('/groceries', date.day, { view: 'shopping' })}>
          <ShoppingBasket size={26} strokeWidth={1.5} />
          <span>
            <strong>{activeLists}</strong>
            <small>
              {activeLists === 1
                ? 'Shopping list with items left'
                : 'Shopping lists with items left'}
            </small>
          </span>
        </Link>
      )}
    </section>
  )
}

function WellbeingOverview({
  date,
  enabled,
}: {
  date: LifeDate
  enabled: LifeCapabilities
}): ReactElement {
  const days = datesInWeek(date.day, date.firstDay)
  const fitness = enabled.has('fitness')
  const care = enabled.has('self-care')
  const rules = enabled.has('rules')
  const period = usePlannerQuery<TrainingPeriod>(
    'fitness',
    '/fitness?' + new URLSearchParams({ from: days[0], to: shift(days[6], 1) }),
    fitness,
  )
  const checks = usePlannerQuery<CheckIn[]>(
    'self-care',
    '/self-care/check-ins?' + new URLSearchParams({ from: date.day, to: shift(date.day, 1) }),
    care,
  )
  const routinePath = '?' + new URLSearchParams({ from: date.day, to: shift(date.day, 1) })
  const routines = usePlannerQuery<RulePage>(
    'routines',
    '/rules' + routinePath + '&section=self-care',
    care,
  )
  const habits = usePlannerQuery<RulePage>(
    'routines',
    '/rules' + routinePath + '&section=rules',
    rules,
  )
  const check = checks.data?.find((entry) => entry.date === date.day)
  const daily = [...(routines.data?.occurrences ?? []), ...(habits.data?.occurrences ?? [])]
    .filter((item) => item.category?.trim().toLowerCase() !== 'home')
    .slice(0, 4)
  const latest = period.data?.measurements.at(-1)
  return (
    <>
      {!fitness && !care && !rules && <SpaceSetup />}
      {fitness && (
        <section className="life-inner-panel life-metrics">
          <div>
            <h3>Workouts this week</h3>
            {period.isPending && <Loading label="Loading training…" />}
            {period.error && <ErrorNotice error={period.error} />}
            {period.data &&
              (period.data.stats.logged || period.data.stats.planned ? (
                <>
                  <strong>
                    {period.data.stats.logged}
                    <small> / {period.data.goal} workouts</small>
                  </strong>
                  <Bar
                    value={Math.min(
                      100,
                      Math.round((period.data.stats.logged * 100) / period.data.goal),
                    )}
                  />
                </>
              ) : (
                <p>Plan your first workout or log one you’ve done.</p>
              ))}
          </div>
          <div>
            <h3>Latest entry this week</h3>
            {latest ? (
              <>
                <strong>
                  {latest.amount} <small>{latest.unit}</small>
                </strong>
                <p>{latest.name}</p>
              </>
            ) : (
              <p>No measurements yet.</p>
            )}
          </div>
        </section>
      )}
      {(care || rules) && (
        <section className="life-inner-panel">
          <div className="life-panel-head">
            <h3>Routines &amp; habits</h3>
            <Link
              className="life-text-link"
              aria-label="Add routine or habit"
              to={lifeHref('/plan/routines', date.day, { add: 'routine' })}
            >
              <Plus size={14} /> Add
            </Link>
          </div>
          {(routines.error || habits.error) && (
            <ErrorNotice error={routines.error ?? habits.error} />
          )}
          {!daily.length && <p>No routines or habits for this day.</p>}
          {daily.map((item) => (
            <Link
              className="life-row"
              key={item.id}
              to={lifeHref(
                item.kind === 'routine' || item.kind === 'activity'
                  ? '/self-care'
                  : '/plan/routines',
                item.date,
                {
                  record: item.id,
                  ...(item.kind === 'habit' || item.kind === 'commitment'
                    ? { section: 'rules' }
                    : {}),
                },
              )}
            >
              <ListChecks size={17} aria-hidden="true" /> <span>{item.title}</span>
              <small>
                {item.steps.length
                  ? item.steps.filter(({ completed }) => completed).length +
                    '/' +
                    item.steps.length +
                    ' steps'
                  : item.state === 'completed'
                    ? 'Done'
                    : item.state === 'skipped'
                      ? 'Skipped'
                      : 'Open'}
              </small>
            </Link>
          ))}
        </section>
      )}
      {care && (
        <section className="life-inner-panel">
          <div className="life-panel-head">
            <h3>Daily check-in</h3>
            <Link className="life-text-link" to={lifeHref('/my-life/wellbeing/records', date.day)}>
              Open records <ArrowRight size={14} />
            </Link>
          </div>
          {checks.error && <ErrorNotice error={checks.error} />}
          <div className="life-check-summary">
            <span>
              <Droplet size={18} /> {check?.water == null ? 'Water' : check.water + ' glasses'}
            </span>
            <span>
              <Smile size={18} />{' '}
              {check?.mood == null
                ? 'Mood'
                : ['Low', 'Meh', 'Okay', 'Good', 'Bright'][check.mood - 1]}
            </span>
            <span>
              <Zap size={18} /> {check?.energy == null ? 'Energy' : check.energy + '/5'}
            </span>
          </div>
        </section>
      )}
    </>
  )
}

export function HomeOverview({
  date,
  enabled,
}: {
  date: LifeDate
  enabled: LifeCapabilities
}): ReactElement {
  const grocery = enabled.has('groceries')
  const upkeep = enabled.has('tasks') || enabled.has('self-care') || enabled.has('rules')
  const lists = usePlannerQuery<ShoppingListSummary[]>('groceries', '/groceries/lists', grocery)
  const list = lists.data?.find(({ purchased, total }) => purchased < total) ?? lists.data?.[0]
  const items = usePlannerQuery<ShoppingListDetail>(
    'groceries',
    '/groceries/lists/' + list?.id,
    grocery && Boolean(list),
  )
  const from = datesInWeek(date.day, date.firstDay)[0]
  const meals = usePlannerQuery<WeeklyMeals>('groceries', '/groceries/meals?from=' + from, grocery)
  const save = usePlannerWrite('groceries')
  return (
    <>
      {!grocery && !upkeep && <SpaceSetup />}
      {grocery && (
        <section className="life-inner-panel">
          <div className="life-panel-head">
            <h3>{list?.title ?? 'Shopping lists'}</h3>
            {list && (
              <small>
                {list.purchased}/{list.total} in basket
              </small>
            )}
          </div>
          {(lists.error || items.error || save.error) && (
            <ErrorNotice error={lists.error ?? items.error ?? save.error} />
          )}
          {lists.isPending && <Loading label="Loading shopping lists…" />}
          {lists.data && !list && <p>Start a list for your next shop.</p>}
          {list && items.data && (
            <fieldset className="life-preview-items" disabled={save.isPending}>
              {items.data.items.slice(0, 4).map((item) => (
                <div className="life-row" data-done={item.purchased} key={item.id}>
                  <Toggle
                    label={'In basket: ' + item.title}
                    value={item.purchased}
                    onClick={() =>
                      save.mutate({
                        path: '/groceries/lists/' + list.id + '/items/' + item.id + '/purchase',
                        method: 'PATCH',
                        body: { purchased: !item.purchased },
                      })
                    }
                  />
                  <span>{item.title}</span>
                  <small>{[item.quantity, item.unit].filter(Boolean).join(' ')}</small>
                </div>
              ))}
            </fieldset>
          )}
          <Link
            className="life-text-link"
            to={lifeHref(
              '/groceries',
              date.day,
              list
                ? { view: 'shopping', list: list.id, add: 'item' }
                : { view: 'shopping', add: 'list' },
            )}
          >
            <Plus size={14} /> {list ? 'Add item' : 'New list'}
          </Link>
        </section>
      )}
      {grocery && (
        <section className="life-inner-panel">
          <div className="life-panel-head">
            <h3>Meals this week</h3>
            <Link
              className="life-text-link"
              to={lifeHref('/groceries', date.day, { view: 'meals', add: 'meal' })}
            >
              Plan a meal <ArrowRight size={14} />
            </Link>
          </div>
          {meals.error && <ErrorNotice error={meals.error} />}
          {meals.data && !meals.data.planned.length && <p>No meals planned for this week.</p>}
          {meals.data?.planned.slice(0, 2).map((meal) => (
            <Link
              className="life-row"
              key={meal.id}
              to={lifeHref('/groceries', meal.date ?? date.day, { view: 'meals' })}
            >
              <CalendarDays size={16} aria-hidden="true" />
              <span>{meal.title}</span>
              <small>{meal.slot}</small>
            </Link>
          ))}
        </section>
      )}
    </>
  )
}

function FinancesOverview({ date, enabled }: { date: string; enabled: boolean }): ReactElement {
  const { preferences } = useWorkspace()
  const from = date.slice(0, 7) + '-01'
  const first = asDate(from)
  first.setMonth(first.getMonth() + 1)
  const period = usePlannerQuery<MoneyPeriod>(
    'money',
    '/money?' + new URLSearchParams({ from, to: dateKey(first), month: from.slice(0, 7) }),
    enabled,
  )
  const total = period.data?.totals.find(({ currency }) => currency === preferences.currency)
  const amount = (minor: string, currency: string): string =>
    formatMoney(minor, currency, preferences.locale)
  const bills =
    period.data?.entries
      .filter((entry) => entry.kind === 'bill' && !entry.paid && entry.date >= date)
      .slice(0, 3) ?? []
  if (!enabled) return <SpaceSetup />
  return (
    <>
      {period.error && <ErrorNotice error={period.error} />}
      {period.isPending && <Loading label="Loading finances…" />}
      <div className="life-finance-preview">
        <section className="life-inner-panel">
          <h3>This month · {preferences.currency}</h3>
          {total ? (
            <>
              <strong className="life-amount">{amount(total.spentMinor, total.currency)}</strong>
              <p>
                {total.budgetMinor === null
                  ? 'Spent so far'
                  : 'of ' + amount(total.budgetMinor, total.currency)}
              </p>
              {Boolean(total.budgetMinor && BigInt(total.budgetMinor) > 0n) &&
                total.budgetMinor && (
                  <Bar
                    value={Math.min(
                      100,
                      Number((BigInt(total.spentMinor) * 100n) / BigInt(total.budgetMinor)),
                    )}
                  />
                )}
            </>
          ) : (
            <p>Record spending or set a budget to start.</p>
          )}
        </section>
        <section className="life-inner-panel">
          <div className="life-panel-head">
            <h3>Upcoming bills</h3>
            <Link className="life-text-link" to={lifeHref('/money', date, { section: 'bills' })}>
              View bills <ArrowRight size={14} />
            </Link>
          </div>
          {period.data && !bills.length && <p>No upcoming bills in this month.</p>}
          {bills.map((bill) => (
            <Link
              className="life-row"
              to={lifeHref(
                '/money',
                bill.date,
                bill.editable ? { section: 'bills', record: bill.id } : { section: 'bills' },
              )}
              key={bill.id + bill.date}
            >
              <Wallet size={16} aria-hidden="true" />
              <span>
                {bill.title}
                <small>
                  {asDate(bill.date).toLocaleDateString(preferences.locale, {
                    day: 'numeric',
                    month: 'short',
                  })}
                  {bill.automaticPayment ? ' · Automatic' : ' · Manual payment'}
                </small>
              </span>
              <small>{amount(bill.amountMinor, bill.currency)}</small>
            </Link>
          ))}
        </section>
      </div>
    </>
  )
}

export function SpaceSetup(): ReactElement {
  return (
    <p className="life-setup">
      <Link className="life-text-link" to="/my-life?manage=spaces">
        Choose capabilities
      </Link>
    </p>
  )
}
