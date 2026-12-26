import { ArrowRight, Plus } from 'lucide-react'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { shift } from '../../shared/planner/model'
import { PlannerWeek, usePlannerDate } from '../../shared/planner/planner-date'
import { Card, Empty } from '../../shared/ui/planner-ui'
import { RoutineCreation } from '../rules/routine-creation'
import type { RuleOccurrence, RulePage } from '../rules/rule-api'
import { RuleOccurrenceContent } from '../rules/rule-occurrence'
import { taskToggle } from '../tasks/task-api'
import type { TaskCategory, TaskPage } from '../tasks/task-api'
import { TaskEditor } from '../tasks/task-editor'
import { TaskRow } from '../tasks/task-row'
import type { ModuleSetting } from '../workspace/workspace-api'
import { LifeHeading, SpaceSetup } from './my-life'
import { lifeHref } from './life-spaces'

const household = 'Home'

export function HomeUpkeep({ embedded = false }: { embedded?: boolean }): ReactElement {
  const modules = useOutletContext<ModuleSetting[]>()
  const date = usePlannerDate()
  const navigate = useNavigate()
  const canTask = modules.some(({ moduleId, enabled }) => enabled && moduleId === 'tasks')
  const canRoutine = modules.some(({ moduleId, enabled }) => enabled && moduleId === 'self-care')
  const canHabit = modules.some(({ moduleId, enabled }) => enabled && moduleId === 'rules')
  const canActivity = canRoutine || canHabit
  const [editor, edit] = useState<'task' | 'routine'>()
  const categories = usePlannerQuery<TaskCategory[]>('tasks', '/tasks/categories', canTask)
  const category = categories.data?.find(
    ({ name }) => name.trim().toLowerCase() === household.toLowerCase(),
  )
  const tasks = usePlannerQuery<TaskPage>(
    'tasks',
    '/tasks?' + new URLSearchParams({ categoryId: category?.id ?? '', limit: '100' }),
    canTask && Boolean(category),
  )
  const duties = usePlannerQuery<TaskPage>(
    'tasks',
    '/tasks?' +
      new URLSearchParams({
        categoryId: category?.id ?? '',
        from: date.day,
        to: shift(date.day, 7),
        limit: '100',
      }),
    canTask && Boolean(category),
  )
  const visibleTasks = [
    ...(tasks.data?.items.filter((task) => !task.seriesId) ?? []),
    ...(duties.data?.items.filter(
      (task) => task.occurrenceDate && task.occurrenceState !== 'skipped',
    ) ?? []),
  ]
  const routines = usePlannerQuery<RulePage>(
    'routines',
    '/rules?' +
      new URLSearchParams({ section: 'self-care', from: date.day, to: shift(date.day, 1) }),
    canRoutine,
  )
  const habits = usePlannerQuery<RulePage>(
    'routines',
    '/rules?' + new URLSearchParams({ section: 'rules', from: date.day, to: shift(date.day, 1) }),
    canHabit,
  )
  const write = usePlannerWrite('tasks')
  const activityQueries = [...(canRoutine ? [routines] : []), ...(canHabit ? [habits] : [])]
  const householdRoutines = activityQueries
    .flatMap((query) => query.data?.occurrences ?? [])
    .filter((item) => item.category?.trim().toLowerCase() === household.toLowerCase())
  const loadingActivities = activityQueries.some((query) => query.isPending)
  return (
    <div className={embedded ? 'home-upkeep-inline' : undefined}>
      <LifeHeading
        title="Household upkeep"
        level={embedded ? 2 : 1}
        caption={
          embedded ? undefined : 'Keep the things you do at home in your shared tasks and routines.'
        }
        action={
          canActivity && (
            <button type="button" className="pill primary" onClick={() => edit('routine')}>
              <Plus size={16} aria-hidden="true" />{' '}
              {canHabit && canRoutine
                ? 'Add routine or habit'
                : canHabit
                  ? 'Add habit'
                  : 'Add routine'}
            </button>
          )
        }
      />
      {!(canTask || canActivity) && <SpaceSetup />}
      {!embedded && (canTask || canActivity) && <PlannerWeek {...date} />}
      <div className="life-deep-panels">
        {canTask && (
          <Card
            title="Household tasks"
            className="life-work-panel"
            action={
              <button type="button" className="pill" onClick={() => edit('task')}>
                <Plus size={15} /> Add task
              </button>
            }
          >
            {categories.isPending || (category && tasks.isPending) ? (
              <Loading label="Loading tasks…" />
            ) : null}
            {categories.error && (
              <RequestFailure error={categories.error} retry={() => void categories.refetch()} />
            )}
            {tasks.error && (
              <RequestFailure error={tasks.error} retry={() => void tasks.refetch()} />
            )}
            {duties.error && <ErrorNotice error={duties.error} />}
            {write.error && <ErrorNotice error={write.error} />}
            {categories.data && (!category || tasks.data) && !visibleTasks.length && (
              <Empty>Tasks created here are filed under Home.</Empty>
            )}
            {visibleTasks.map((task) => (
              <TaskRow
                key={task.id + (task.occurrenceDate ?? '')}
                task={task}
                disabled={write.isPending}
                onEdit={() =>
                  editTask(task.id, task.occurrenceDate ?? task.scheduledDate ?? date.day)
                }
                onToggle={() => write.mutate(taskToggle(task))}
              />
            ))}
            {tasks.data?.nextOffset != null && (
              <p className="meta">Open Tasks to browse the remaining records.</p>
            )}
            <Link className="life-text-link" to={lifeHref('/tasks', date.day, { view: 'all' })}>
              Open all tasks <ArrowRight size={14} />
            </Link>
          </Card>
        )}
        {canActivity && (
          <Card title="Household routines" className="life-work-panel">
            {loadingActivities && <Loading label="Loading routines…" />}
            {activityQueries
              .filter((query) => query.error)
              .map((query) => (
                <RequestFailure
                  key={query === routines ? 'routines' : 'habits'}
                  error={query.error}
                  retry={() => void query.refetch()}
                />
              ))}
            {!loadingActivities &&
              activityQueries.every((query) => query.data) &&
              !householdRoutines.length && (
                <Empty>No household routines or habits scheduled for this day.</Empty>
              )}
            {householdRoutines.map((item) => (
              <RuleOccurrenceContent
                key={item.id}
                occurrence={item}
                careCard
                onEdit={() => editRoutine(item)}
              />
            ))}
            <Link className="life-text-link" to={lifeHref('/plan/routines', date.day)}>
              Open all routines <ArrowRight size={14} />
            </Link>
          </Card>
        )}
      </div>
      {editor === 'task' && (
        <TaskEditor day={date.day} defaultCategory={household} close={() => edit(undefined)} />
      )}
      {editor === 'routine' && (
        <RoutineCreation
          day={date.day}
          simple={canHabit}
          checklist={canRoutine}
          defaultCategory={household}
          close={() => edit(undefined)}
        />
      )}
    </div>
  )

  function editTask(record: string, day: string): void {
    navigate(lifeHref('/tasks', day, { record }))
  }
  function editRoutine({ id, date, kind }: RuleOccurrence): void {
    navigate(
      lifeHref('/plan/routines', date, {
        record: id,
        section: kind === 'habit' ? 'rules' : 'self-care',
      }),
    )
  }
}
