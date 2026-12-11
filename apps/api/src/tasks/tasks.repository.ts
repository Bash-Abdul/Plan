import { ConflictException, Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import { Prisma } from '../generated/prisma/client.js'
import type { SeriesVersion } from '../recurrence/recurrence.types.js'
import type {
  ScheduledTask,
  Subtask,
  Task,
  TaskCategory,
  TaskFilter,
  TaskInput,
} from './task.types.js'

const details = {
  category: { select: { id: true, name: true } },
  subtasks: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.TaskInclude

function subtaskView(row: { id: string; title: string; completedAt: Date | null }): Subtask {
  return { id: row.id, title: row.title, completedAt: row.completedAt?.toISOString() ?? null }
}

function taskView(row: Prisma.TaskGetPayload<{ include: typeof details }>): Task {
  const {
    id,
    title,
    description,
    priority,
    scheduledDate,
    scheduledTime,
    deadline,
    categoryId,
    category,
    seriesId,
    retired,
  } = row
  return {
    id,
    title,
    description,
    priority,
    scheduledDate,
    scheduledTime,
    deadline,
    categoryId,
    category,
    seriesId,
    retired,
    completedAt: row.completedAt?.toISOString() ?? null,
    subtasks: row.subtasks.map(subtaskView),
  }
}

export type DeadlineVersion = SeriesVersion & { taskId: string; title: string }

@Injectable()
export class TasksRepository {
  constructor(private readonly db: Database) {}

  atomically<T>(operation: () => Promise<T>): Promise<T> {
    return this.db.transaction(operation)
  }

  async list(userId: string, filter: TaskFilter): Promise<Task[]> {
    const scheduled = filter.from && filter.to ? { gte: filter.from, lt: filter.to } : undefined
    const where: Prisma.TaskWhereInput = {
      userId,
      retired: false,
      seriesId: scheduled ? null : undefined,
      categoryId: filter.categoryId,
      completedAt:
        filter.status === 'open' ? null : filter.status === 'completed' ? { not: null } : undefined,
      OR: scheduled
        ? [
            { scheduledDate: scheduled },
            { deadline: scheduled },
            ...(filter.carryForward
              ? [
                  {
                    completedAt: null,
                    OR: [
                      { scheduledDate: { lt: filter.carryForward } },
                      { deadline: { lt: filter.carryForward } },
                    ],
                  },
                ]
              : []),
          ]
        : undefined,
    }
    const order: Prisma.TaskOrderByWithRelationInput =
      filter.sort === 'deadline'
        ? { deadline: { sort: 'asc', nulls: 'last' } }
        : { scheduledDate: { sort: 'asc', nulls: 'last' } }
    const rows = await this.db.persistence.task.findMany({
      where,
      include: details,
      orderBy: [order, { scheduledTime: 'asc' }, { id: 'asc' }],
      skip: filter.offset,
      take: filter.limit + 1,
    })
    return rows.map(taskView)
  }

  unscheduledOpen(userId: string): Promise<{ id: string; title: string }[]> {
    return this.db.persistence.task.findMany({
      where: {
        userId,
        retired: false,
        seriesId: null,
        scheduledDate: null,
        deadline: null,
        completedAt: null,
      },
      select: { id: true, title: true },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 20,
    })
  }

  async dailyTotals(userId: string, date: string): Promise<{ total: number; completed: number }> {
    const db = this.db.persistence.task
    const where = {
      userId,
      retired: false,
      seriesId: null,
      OR: [{ scheduledDate: date }, { deadline: date }],
    }
    const [total, completed] = await Promise.all([
      db.count({ where }),
      db.count({ where: { ...where, completedAt: { not: null } } }),
    ])
    return { total, completed }
  }

  occurrenceChecks(
    occurrences: { taskId: string; date: string }[],
  ): Promise<{ subtaskId: string; date: string; completedAt: Date }[]> {
    if (!occurrences.length) return Promise.resolve([])
    return this.db.persistence.taskSubtaskOccurrence.findMany({
      where: { OR: occurrences.map(({ taskId, date }) => ({ date, subtask: { taskId } })) },
      select: { subtaskId: true, date: true, completedAt: true },
    })
  }

  async checkInOccurrence(subtaskId: string, date: string, completed: boolean): Promise<void> {
    const db = this.db.persistence.taskSubtaskOccurrence
    if (completed) {
      await db.createMany({ data: { subtaskId, date }, skipDuplicates: true })
    } else {
      await db.deleteMany({ where: { subtaskId, date } })
    }
  }

  private carriedOverWhere(userId: string, today: string): Prisma.TaskWhereInput {
    return {
      userId,
      retired: false,
      seriesId: null,
      completedAt: null,
      OR: [{ scheduledDate: { lt: today } }, { scheduledDate: null, deadline: { lt: today } }],
    }
  }

  async carriedOver(userId: string, today: string): Promise<Task[]> {
    const rows = await this.db.persistence.task.findMany({
      where: this.carriedOverWhere(userId, today),
      include: details,
      orderBy: [{ scheduledDate: 'asc' }, { deadline: 'asc' }, { id: 'asc' }],
      take: 100,
    })
    return rows.map(taskView)
  }

  async moveCarriedOver(userId: string, today: string): Promise<void> {
    await this.db.persistence.task.updateMany({
      where: this.carriedOverWhere(userId, today),
      data: { scheduledDate: today },
    })
  }

  async unfinishedBefore(userId: string, day: string, limit: number): Promise<Task[]> {
    const rows = await this.db.persistence.task.findMany({
      where: {
        userId,
        retired: false,
        seriesId: null,
        completedAt: null,
        OR: [{ deadline: { lt: day } }, { scheduledDate: { lt: day } }],
      },
      include: details,
      orderBy: [{ deadline: 'asc' }, { scheduledDate: 'asc' }, { id: 'asc' }],
      take: limit + 1,
    })
    return rows.map(taskView)
  }

  async scheduled(userId: string, from: string, to: string): Promise<ScheduledTask[]> {
    const rows = await this.db.persistence.task.findMany({
      where: { userId, retired: false, seriesId: null, scheduledDate: { gte: from, lt: to } },
      select: {
        id: true,
        title: true,
        scheduledDate: true,
        scheduledTime: true,
        completedAt: true,
      },
      orderBy: [{ scheduledDate: 'asc' }, { scheduledTime: 'asc' }, { id: 'asc' }],
      take: 301,
    })
    return rows.flatMap(({ completedAt, scheduledDate, ...row }) =>
      scheduledDate ? [{ ...row, scheduledDate, completed: Boolean(completedAt) }] : [],
    )
  }

  async seriesCandidates(
    userId: string,
    from: string,
    to: string,
    categoryId?: string,
  ): Promise<Task[]> {
    const rows = await this.db.persistence.task.findMany({
      where: {
        userId,
        categoryId,
        series: {
          versions: {
            some: {
              effectiveOn: { lt: to },
              startDate: { lt: to },
              AND: [
                { OR: [{ endsBefore: null }, { endsBefore: { gt: from } }] },
                { OR: [{ until: null }, { until: { gte: from } }] },
              ],
            },
          },
        },
      },
      include: details,
      orderBy: { id: 'asc' },
      take: 301,
    })
    return rows.map(taskView)
  }

  deadlineVersions(userId: string, from: string, to: string): Promise<DeadlineVersion[]> {
    return this.db.persistence.$queryRaw<DeadlineVersion[]>`
      SELECT version.*, task.id AS "taskId", task.title
      FROM "Task" AS task
      JOIN "SeriesVersion" AS version ON version."seriesId" = task."seriesId"
      WHERE task."userId" = ${userId} AND version."deadlineOffset" <> 0
        AND greatest(version."startDate"::date, version."effectiveOn"::date) < ${to}::date - version."deadlineOffset"
        AND (version."endsBefore" IS NULL OR version."endsBefore"::date > ${from}::date - version."deadlineOffset")
        AND (version."until" IS NULL OR version."until"::date >= ${from}::date - version."deadlineOffset")
      ORDER BY version."seriesId", version."effectiveOn"
      LIMIT 301
    `
  }

  deadlineStates(
    windows: { seriesId: string; from: string; to: string }[],
  ): Promise<{ seriesId: string; date: string; status: 'completed' | 'skipped' }[]> {
    if (!windows.length) return Promise.resolve([])
    return this.db.persistence.seriesState.findMany({
      where: {
        OR: windows.map(({ seriesId, from, to }) => ({ seriesId, date: { gte: from, lt: to } })),
      },
      select: { seriesId: true, date: true, status: true },
    })
  }

  async find(userId: string, id: string): Promise<Task | null> {
    const row = await this.db.persistence.task.findUnique({
      where: { id, userId },
      include: details,
    })
    return row && taskView(row)
  }

  async lock(userId: string, id: string): Promise<boolean> {
    const rows = await this.db.persistence.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Task" WHERE id = ${id}::uuid AND "userId" = ${userId} FOR UPDATE
    `
    return rows.length > 0
  }

  async create(userId: string, input: TaskInput & { seriesId?: string }): Promise<Task> {
    return taskView(
      await this.db.persistence.task.create({ data: { userId, ...input }, include: details }),
    )
  }

  async update(
    userId: string,
    id: string,
    input: Partial<TaskInput> & { completedAt?: Date | null; seriesId?: string; retired?: boolean },
  ): Promise<Task> {
    return taskView(
      await this.db.persistence.task.update({
        where: { id, userId },
        data: input,
        include: details,
      }),
    )
  }

  async remove(userId: string, id: string): Promise<boolean> {
    const result = await this.db.persistence.task.deleteMany({ where: { id, userId } })
    return result.count > 0
  }

  async categories(userId: string): Promise<TaskCategory[]> {
    return this.db.persistence.taskCategory.findMany({
      where: { userId },
      select: { id: true, name: true },
      orderBy: { nameKey: 'asc' },
      take: 501,
    })
  }

  async lockCategoryCreation(userId: string): Promise<void> {
    await this.db.persistence
      .$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`
  }

  findCategoryByName(userId: string, nameKey: string): Promise<TaskCategory | null> {
    return this.db.persistence.taskCategory.findUnique({
      where: { userId_nameKey: { userId, nameKey } },
      select: { id: true, name: true },
    })
  }

  async lockCategory(userId: string, id: string): Promise<boolean> {
    const rows = await this.db.persistence.$queryRaw<{ id: string }[]>`
      SELECT id FROM "TaskCategory" WHERE id = ${id}::uuid AND "userId" = ${userId} FOR UPDATE
    `
    return rows.length > 0
  }

  async addCategory(userId: string, name: string, nameKey: string): Promise<TaskCategory> {
    try {
      return await this.db.persistence.taskCategory.create({
        data: { userId, name, nameKey },
        select: { id: true, name: true },
      })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A category with this name already exists')
      }
      throw error
    }
  }

  async removeCategory(userId: string, id: string): Promise<void> {
    await this.db.persistence.task.updateMany({
      where: { userId, categoryId: id },
      data: { categoryId: null },
    })
    await this.db.persistence.taskCategory.delete({ where: { userId_id: { userId, id } } })
  }

  async addSubtask(taskId: string, title: string): Promise<Subtask> {
    return subtaskView(await this.db.persistence.taskSubtask.create({ data: { taskId, title } }))
  }

  async updateSubtask(
    taskId: string,
    id: string,
    input: { title?: string; completedAt?: Date | null },
  ): Promise<Subtask> {
    return subtaskView(
      await this.db.persistence.taskSubtask.update({ where: { id, taskId }, data: input }),
    )
  }

  async removeSubtask(taskId: string, id: string): Promise<void> {
    await this.db.persistence.taskSubtask.delete({ where: { id, taskId } })
  }
}
