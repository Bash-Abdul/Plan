import { AssistanceWakeupService } from '../assistance/assistance-wakeup.service.js'
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import {
  DAY_MS,
  localDate,
  requireDate,
  requireRange,
  requiredText,
  shiftDate,
} from '../planner/dates.js'
import { happensOn, planSeries } from '../recurrence/recurrence.js'
import { SeriesService } from '../recurrence/series.service.js'
import type { OccurrenceState, RepeatRule, SeriesPlan } from '../recurrence/recurrence.types.js'
import { UsersService } from '../users/users.service.js'
import type { TasksQuery, WriteTask } from './task.dto.js'
import { TasksRepository } from './tasks.repository.js'
import type {
  ScheduledTask,
  Subtask,
  Task,
  TaskCategory,
  TaskInput,
  TaskView,
} from './task.types.js'

function normalizedTask(input: WriteTask): TaskInput {
  const schedule = input.scheduledDate ? requireDate(input.scheduledDate) : null
  if (input.scheduledTime && !schedule)
    throw new BadRequestException('Choose a scheduled date before a time')
  return {
    title: requiredText(input.title),
    description: input.description?.trim() || null,
    categoryId: input.categoryId ?? null,
    priority: input.priority ?? 'medium',
    deadline: input.deadline ? requireDate(input.deadline) : null,
    scheduledDate: schedule,
    scheduledTime: input.scheduledTime ?? null,
  }
}

function taskPlan(task: TaskInput, repeat: RepeatRule): SeriesPlan {
  if (!task.scheduledDate) throw new BadRequestException('A repeating task needs a scheduled date')
  const deadlineOffset = task.deadline
    ? (Date.parse(task.deadline) - Date.parse(task.scheduledDate)) / DAY_MS
    : null
  return planSeries(task.scheduledDate, repeat, { time: task.scheduledTime, deadlineOffset })
}

@Injectable()
export class TasksService {
  constructor(
    private readonly wakeup: AssistanceWakeupService,
    private readonly repository: TasksRepository,
    private readonly users: UsersService,
    private readonly series: SeriesService,
  ) {}

  async list(
    userId: string,
    filter: TasksQuery,
  ): Promise<{ items: TaskView[]; nextOffset: number | null; truncated?: boolean }> {
    if (filter.from || filter.to) requireRange(filter.from ?? '', filter.to ?? '')
    if (filter.carryForward) requireDate(filter.carryForward)
    const range = filter.from && filter.to ? { from: filter.from, to: filter.to } : null
    const [rows, preferences, repeating] = await Promise.all([
      this.repository.list(
        userId,
        range ? { ...filter, offset: 0, limit: filter.offset + filter.limit } : filter,
      ),
      this.users.getPreferences(userId),
      range ? this.repeating(userId, range.from, range.to, filter.categoryId) : null,
    ])
    const today = localDate(preferences.timezone)
    const sorted = repeating
      ? [
          ...rows,
          ...repeating.items.filter(
            (row) =>
              !filter.status ||
              (filter.status === 'completed'
                ? row.occurrenceState === 'completed'
                : row.occurrenceState === 'open'),
          ),
        ].sort((a, b) => {
          const date = (task: Task) =>
            (filter.sort === 'deadline' ? task.deadline : task.scheduledDate) ?? '￿'
          return (
            date(a).localeCompare(date(b)) ||
            (a.scheduledTime ?? '99:99').localeCompare(b.scheduledTime ?? '99:99') ||
            a.id.localeCompare(b.id)
          )
        })
      : rows
    const start = range ? filter.offset : 0
    const page = sorted.slice(start, start + filter.limit)
    const checks = await this.repository.occurrenceChecks(
      page.flatMap((task) =>
        task.occurrenceDate && task.subtasks.length
          ? [{ taskId: task.id, date: task.occurrenceDate }]
          : [],
      ),
    )
    const timestamps = new Map(
      checks.map(({ subtaskId, date, completedAt }) => [
        subtaskId + ':' + date,
        completedAt.toISOString(),
      ]),
    )
    return {
      items: page.map((row) => ({
        ...row,
        subtasks: row.seriesId
          ? row.subtasks.map((item) => ({
              ...item,
              completedAt: timestamps.get(item.id + ':' + row.occurrenceDate) ?? null,
            }))
          : row.subtasks,
        overdue:
          !row.completedAt &&
          row.occurrenceState !== 'skipped' &&
          row.deadline !== null &&
          row.deadline < today,
      })),
      nextOffset: sorted.length > start + filter.limit ? filter.offset + filter.limit : null,
      ...(repeating?.truncated ? { truncated: true } : {}),
    }
  }

  async dailyProgress(
    userId: string,
    date: string,
  ): Promise<{ completed: number; total: number } | null> {
    const [single, repeating] = await Promise.all([
      this.repository.dailyTotals(userId, date),
      this.repeating(userId, date, shiftDate(date, 1)),
    ])
    if (repeating.truncated) return null
    const occurrences = repeating.items.filter((item) => item.occurrenceState !== 'skipped')
    return {
      completed:
        single.completed +
        occurrences.filter((item) => item.occurrenceState === 'completed').length,
      total: single.total + occurrences.length,
    }
  }

  unscheduledOpen(userId: string): Promise<{ id: string; title: string }[]> {
    return this.repository.unscheduledOpen(userId)
  }

  async unfinishedBefore(
    userId: string,
    day: string,
    limit: number,
  ): Promise<{ items: TaskView[]; truncated: boolean }> {
    const tasks = await this.repository.unfinishedBefore(userId, day, limit)
    return {
      items: tasks.slice(0, limit).map((task) => ({
        ...task,
        overdue: task.deadline !== null && task.deadline < day,
      })),
      truncated: tasks.length > limit,
    }
  }

  private async repeating(
    userId: string,
    from: string,
    to: string,
    categoryId?: string,
  ): Promise<{ items: Task[]; truncated: boolean }> {
    const rows = await this.repository.seriesCandidates(userId, from, to, categoryId)
    const bySeries = new Map(
      rows.slice(0, 300).flatMap((row) => (row.seriesId ? [[row.seriesId, row] as const] : [])),
    )
    const occurrences = await this.series.occurrences([...bySeries.keys()], from, to)
    const items = occurrences.flatMap((occurrence) => {
      const row = bySeries.get(occurrence.seriesId)
      if (!row) return []
      return [
        {
          ...row,
          occurrenceDate: occurrence.date,
          occurrenceState: occurrence.state,
          scheduledDate: occurrence.date,
          scheduledTime: occurrence.plan.time,
          deadline:
            occurrence.plan.deadlineOffset === null
              ? null
              : shiftDate(occurrence.date, occurrence.plan.deadlineOffset),
          completedAt: occurrence.completedAt,
        },
      ]
    })
    return { items, truncated: rows.length > 300 }
  }

  async scheduled(
    userId: string,
    from: string,
    to: string,
  ): Promise<{ items: ScheduledTask[]; truncated: boolean }> {
    requireRange(from, to)
    const [singles, repeating] = await Promise.all([
      this.repository.scheduled(userId, from, to),
      this.repeating(userId, from, to),
    ])
    const rows = [
      ...singles,
      ...repeating.items.flatMap((row) =>
        row.scheduledDate && row.occurrenceState !== 'skipped'
          ? [
              {
                id: row.id,
                title: row.title,
                scheduledDate: row.scheduledDate,
                scheduledTime: row.scheduledTime,
                completed: !!row.completedAt,
                occurrenceDate: row.occurrenceDate,
              },
            ]
          : [],
      ),
    ].sort(
      (a, b) =>
        a.scheduledDate.localeCompare(b.scheduledDate) ||
        (a.scheduledTime ?? '99:99').localeCompare(b.scheduledTime ?? '99:99') ||
        a.id.localeCompare(b.id),
    )
    return { items: rows.slice(0, 300), truncated: rows.length > 300 || repeating.truncated }
  }

  async recurringDeadlines(
    userId: string,
    from: string,
    to: string,
  ): Promise<{
    items: { id: string; title: string; date: string; occurrenceDate: string; completed: boolean }[]
    truncated: boolean
  }> {
    requireRange(from, to)
    const versions = await this.repository.deadlineVersions(userId, from, to)
    const windows = versions.slice(0, 300).flatMap((version) => {
      if (version.deadlineOffset === null) return []
      const start = shiftDate(from, -version.deadlineOffset)
      const end = shiftDate(to, -version.deadlineOffset)
      const lower = [start, version.effectiveOn, version.startDate].sort()[2]
      const upper = version.endsBefore && version.endsBefore < end ? version.endsBefore : end
      return lower < upper ? [{ version, seriesId: version.seriesId, from: lower, to: upper }] : []
    })
    const states = new Map(
      (await this.repository.deadlineStates(windows)).map(({ seriesId, date, status }) => [
        seriesId + ':' + date,
        status,
      ]),
    )
    const items = []
    for (const { version, from: start, to: end } of windows) {
      for (
        let occurrenceDate = start;
        occurrenceDate < end;
        occurrenceDate = shiftDate(occurrenceDate, 1)
      ) {
        if (!happensOn(version, occurrenceDate)) continue
        const state = states.get(version.seriesId + ':' + occurrenceDate)
        if (state === 'skipped') continue
        items.push({
          id: version.taskId,
          title: version.title,
          date: shiftDate(occurrenceDate, version.deadlineOffset ?? 0),
          occurrenceDate,
          completed: state === 'completed',
        })
      }
    }
    items.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    return { items: items.slice(0, 300), truncated: items.length > 300 || versions.length > 300 }
  }

  async get(userId: string, id: string): Promise<Task> {
    const row = await this.repository.find(userId, id)
    if (!row) throw new NotFoundException('Task not found')
    if (!row.seriesId) return row
    return {
      ...row,
      repeat: await this.series.repeat(row.seriesId),
      subtasks: row.subtasks.map((item) => ({ ...item, completedAt: null })),
    }
  }

  async occurrenceChecklist(userId: string, id: string, date: string): Promise<Subtask[]> {
    const task = await this.get(userId, id)
    if (!task.seriesId) throw new NotFoundException('Occurrence not found')
    await this.series.requireOccurrence(task.seriesId, date)
    const completed = new Map(
      (await this.repository.occurrenceChecks([{ taskId: id, date }])).map((item) => [
        item.subtaskId,
        item.completedAt.toISOString(),
      ]),
    )
    return task.subtasks.map((item) => ({ ...item, completedAt: completed.get(item.id) ?? null }))
  }

  completeOccurrenceSubtask(
    userId: string,
    taskId: string,
    date: string,
    subtaskId: string,
    completed: boolean,
  ): Promise<void> {
    return this.repository.atomically(async () => {
      await this.requireLock(userId, taskId)
      const task = await this.get(userId, taskId)
      if (!task.seriesId || !task.subtasks.some((item) => item.id === subtaskId))
        throw new NotFoundException('Occurrence checklist item not found')
      const occurrence = await this.series.requireOccurrence(task.seriesId, date)
      if (occurrence.state === 'skipped')
        throw new ConflictException('Reopen this occurrence before editing its checklist')
      await this.repository.checkInOccurrence(subtaskId, date, completed)
    })
  }

  private async checkCategory(userId: string, id: string | null): Promise<void> {
    if (id && !(await this.repository.lockCategory(userId, id))) {
      throw new NotFoundException('Task category not found')
    }
  }

  private async resolveCategory(userId: string, input: WriteTask): Promise<string | null> {
    if (input.categoryId && input.categoryName)
      throw new BadRequestException('Choose an existing category or enter a new one')
    if (!input.categoryName) {
      const id = input.categoryId ?? null
      await this.checkCategory(userId, id)
      return id
    }
    const name = requiredText(input.categoryName).normalize('NFC')
    await this.repository.lockCategoryCreation(userId)
    const existing = await this.repository.findCategoryByName(userId, name.toLowerCase())
    const id = existing?.id ?? (await this.createCategory(userId, name)).id
    await this.checkCategory(userId, id)
    return id
  }

  private async requireLock(userId: string, id: string): Promise<void> {
    if (!(await this.repository.lock(userId, id))) throw new NotFoundException('Task not found')
  }

  create(userId: string, input: WriteTask): Promise<Task> {
    const fields = normalizedTask(input)
    return this.repository.atomically(async () => {
      const task = { ...fields, categoryId: await this.resolveCategory(userId, input) }
      const seriesId =
        input.repeat && input.repeat.frequency !== 'once'
          ? await this.series.create(userId, taskPlan(task, input.repeat))
          : undefined
      const created = await this.repository.create(userId, { ...task, seriesId })
      if (task.deadline) await this.wakeup.changed(userId, 'tasks')
      return created
    })
  }

  replace(userId: string, id: string, input: WriteTask): Promise<Task> {
    const fields = normalizedTask(input)
    return this.repository.atomically(async () => {
      const task = { ...fields, categoryId: await this.resolveCategory(userId, input) }
      await this.requireLock(userId, id)
      const previous = await this.get(userId, id)
      if (fields.deadline) await this.wakeup.changed(userId, 'tasks')
      if (previous.retired) throw new ConflictException('This series has ended')
      const tomorrow = shiftDate(localDate((await this.users.getPreferences(userId)).timezone), 1)
      if (previous.seriesId) {
        await this.series.revise(
          previous.seriesId,
          tomorrow,
          taskPlan(task, input.repeat ?? previous.repeat ?? { frequency: 'once' }),
        )
        return this.repository.update(userId, id, task)
      }
      if (input.repeat && input.repeat.frequency !== 'once') {
        const plan = taskPlan(task, input.repeat)
        const priorDate = previous.scheduledDate
        const keepPrior = previous.completedAt && priorDate && priorDate < tomorrow
        const seriesId = await this.series.create(
          userId,
          keepPrior ? taskPlan(previous, { frequency: 'once' }) : plan,
        )
        if (keepPrior && priorDate && previous.completedAt) {
          await this.series.preserveCompletion(seriesId, priorDate, new Date(previous.completedAt))
          for (const item of previous.subtasks) {
            if (item.completedAt) await this.repository.checkInOccurrence(item.id, priorDate, true)
          }
          await this.series.revise(seriesId, tomorrow, plan)
        }
        return this.repository.update(userId, id, { ...task, seriesId, completedAt: null })
      }
      return this.repository.update(userId, id, task)
    })
  }

  complete(userId: string, id: string, completed: boolean): Promise<Task> {
    return this.repository.atomically(async () => {
      await this.requireLock(userId, id)
      const task = await this.get(userId, id)
      if (task.seriesId) throw new ConflictException('Choose an individual occurrence')
      if ((task.completedAt !== null) === completed) return task
      return this.repository.update(userId, id, { completedAt: completed ? new Date() : null })
    })
  }

  async carriedOver(userId: string): Promise<Task[]> {
    const { timezone } = await this.users.getPreferences(userId)
    return this.repository.carriedOver(userId, localDate(timezone))
  }

  async moveCarriedOver(userId: string): Promise<void> {
    const { timezone } = await this.users.getPreferences(userId)
    await this.repository.moveCarriedOver(userId, localDate(timezone))
  }

  carryForward(userId: string, id: string, date: string): Promise<Task> {
    requireDate(date)
    return this.repository.atomically(async () => {
      await this.requireLock(userId, id)
      const task = await this.get(userId, id)
      if (task.seriesId) throw new ConflictException('Edit the repeating schedule instead')
      if (task.completedAt) throw new ConflictException('Reopen the task before rescheduling it')
      return this.repository.update(userId, id, { scheduledDate: date })
    })
  }

  setOccurrence(userId: string, id: string, date: string, state: OccurrenceState): Promise<void> {
    return this.repository.atomically(async () => {
      await this.requireLock(userId, id)
      const task = await this.get(userId, id)
      if (!task.seriesId) throw new NotFoundException('Occurrence not found')
      await this.series.changeState(task.seriesId, date, state)
    })
  }

  remove(userId: string, id: string): Promise<void> {
    return this.repository.atomically(async () => {
      await this.requireLock(userId, id)
      const task = await this.get(userId, id)
      if (task.seriesId) {
        if (task.retired) return
        const today = localDate((await this.users.getPreferences(userId)).timezone)
        await this.series.retire(task.seriesId, shiftDate(today, 1))
        await this.repository.update(userId, id, { retired: true })
      } else await this.repository.remove(userId, id)
    })
  }

  categories(userId: string): Promise<TaskCategory[]> {
    return this.repository.categories(userId)
  }

  addCategory(userId: string, input: string): Promise<TaskCategory> {
    const name = requiredText(input).normalize('NFC')
    return this.repository.atomically(async () => {
      await this.repository.lockCategoryCreation(userId)
      return this.createCategory(userId, name)
    })
  }

  private async createCategory(userId: string, name: string): Promise<TaskCategory> {
    if ((await this.categories(userId)).length >= 500)
      throw new ConflictException('Category limit reached')
    return this.repository.addCategory(userId, name, name.toLowerCase())
  }

  removeCategory(userId: string, id: string): Promise<void> {
    return this.repository.atomically(async () => {
      if (!(await this.repository.lockCategory(userId, id)))
        throw new NotFoundException('Task category not found')
      return this.repository.removeCategory(userId, id)
    })
  }

  addSubtask(userId: string, taskId: string, title: string): Promise<Subtask> {
    const name = requiredText(title)
    return this.repository.atomically(async () => {
      await this.requireLock(userId, taskId)
      if ((await this.get(userId, taskId)).subtasks.length >= 30)
        throw new ConflictException('Checklist limit reached')
      return this.repository.addSubtask(taskId, name)
    })
  }

  changeSubtask(
    userId: string,
    taskId: string,
    id: string,
    change: { title?: string; completed?: boolean },
  ): Promise<Subtask> {
    return this.repository.atomically(async () => {
      await this.requireLock(userId, taskId)
      const task = await this.get(userId, taskId)
      if (task.seriesId && 'completed' in change)
        throw new ConflictException('Choose a specific task occurrence')
      const item = task.subtasks.find((row) => row.id === id)
      if (!item) throw new NotFoundException('Checklist item not found')
      return this.repository.updateSubtask(taskId, id, {
        title: change.title === undefined ? undefined : requiredText(change.title),
        completedAt:
          change.completed === undefined
            ? undefined
            : change.completed
              ? item.completedAt
                ? new Date(item.completedAt)
                : new Date()
              : null,
      })
    })
  }

  removeSubtask(userId: string, taskId: string, id: string): Promise<void> {
    return this.repository.atomically(async () => {
      await this.requireLock(userId, taskId)
      if (!(await this.get(userId, taskId)).subtasks.some((item) => item.id === id)) {
        throw new NotFoundException('Checklist item not found')
      }
      return this.repository.removeSubtask(taskId, id)
    })
  }
}
