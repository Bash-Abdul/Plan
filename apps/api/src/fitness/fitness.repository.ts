import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import type {
  DailyWorkouts,
  Measurement,
  TrainingPeriod,
  Workout,
  WorkoutLog,
  WorkoutPlan,
} from './fitness.types.js'

const workout = {
  id: true,
  title: true,
  category: true,
  date: true,
  time: true,
  duration: true,
  note: true,
} as const
const planFields = { ...workout, log: { select: { id: true } } } as const
const logFields = { ...workout, planId: true } as const
const measurement = { id: true, name: true, date: true, amount: true, unit: true } as const

function plan({
  log,
  ...fields
}: Omit<WorkoutPlan, 'logged' | 'logId'> & { log: { id: string } | null }): WorkoutPlan {
  return { ...fields, logged: Boolean(log), logId: log?.id ?? null }
}

@Injectable()
export class FitnessRepository {
  constructor(private readonly db: Database) {}

  atomically<T>(operation: () => Promise<T>): Promise<T> {
    return this.db.transaction(operation)
  }

  async lockPlan(userId: string, id: string): Promise<boolean> {
    return (
      (
        await this.db.persistence.$queryRaw<{ id: string }[]>`
      SELECT id FROM "WorkoutPlan" WHERE id = ${id}::uuid AND "userId" = ${userId} FOR UPDATE
    `
      ).length > 0
    )
  }

  async plan(userId: string, id: string): Promise<WorkoutPlan | null> {
    const row = await this.db.persistence.workoutPlan.findUnique({
      where: { userId, id },
      select: planFields,
    })
    return row && plan(row)
  }

  async createPlan(userId: string, input: Workout): Promise<WorkoutPlan> {
    return plan(
      await this.db.persistence.workoutPlan.create({
        data: { userId, ...input },
        select: planFields,
      }),
    )
  }

  async editPlan(userId: string, id: string, input: Workout): Promise<boolean> {
    return (
      (await this.db.persistence.workoutPlan.updateMany({ where: { userId, id }, data: input }))
        .count > 0
    )
  }

  async removePlan(userId: string, id: string): Promise<boolean> {
    return (await this.db.persistence.workoutPlan.deleteMany({ where: { userId, id } })).count > 0
  }

  saveLog(userId: string, log: Workout, planId?: string): Promise<WorkoutLog> {
    const db = this.db.persistence.workoutLog
    if (planId)
      return db.upsert({
        where: { planId },
        create: { userId, planId, ...log },
        update: {},
        select: logFields,
      })
    return db.create({ data: { userId, ...log }, select: logFields })
  }

  async removeLog(userId: string, id: string): Promise<boolean> {
    return (await this.db.persistence.workoutLog.deleteMany({ where: { userId, id } })).count > 0
  }

  async measurement(userId: string, fields: Measurement, id?: string): Promise<boolean> {
    const db = this.db.persistence.fitnessMeasurement
    if (id) return (await db.updateMany({ where: { userId, id }, data: fields })).count > 0
    await db.create({ data: { userId, ...fields } })
    return true
  }

  async removeMeasurement(userId: string, id: string): Promise<boolean> {
    return (
      (await this.db.persistence.fitnessMeasurement.deleteMany({ where: { userId, id } })).count > 0
    )
  }

  async saveGoal(userId: string, effectiveOn: string, count: number): Promise<void> {
    await this.db.persistence.workoutGoal.upsert({
      where: { userId_effectiveOn: { userId, effectiveOn } },
      create: { userId, effectiveOn, count },
      update: { count },
    })
  }

  async dailyWorkouts(userId: string, date: string): Promise<DailyWorkouts> {
    const db = this.db.persistence.workoutPlan
    const where = { userId, date }
    const [rows, counts] = await Promise.all([
      db.findMany({
        where,
        orderBy: [{ time: 'asc' }, { id: 'asc' }],
        take: 100,
        select: planFields,
      }),
      this.db.persistence.$queryRaw<{ total: number; completed: number }[]>`
        SELECT COUNT(*)::int AS total, COUNT(log.id)::int AS completed
        FROM "WorkoutPlan" plan LEFT JOIN "WorkoutLog" log ON log."planId" = plan.id
        WHERE plan."userId" = ${userId} AND plan.date = ${date}
      `,
    ])
    const { completed, total } = counts[0] ?? { completed: 0, total: 0 }
    return { plans: rows.map(plan), completed, total, truncated: total > rows.length }
  }

  async scheduled(userId: string, from: string, to: string): Promise<WorkoutPlan[]> {
    const rows = await this.db.persistence.workoutPlan.findMany({
      where: { userId, date: { gte: from, lt: to } },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      take: 301,
      select: planFields,
    })
    return rows.map(plan)
  }

  async period(userId: string, from: string, to: string): Promise<TrainingPeriod> {
    const db = this.db.persistence
    const where = { userId, date: { gte: from, lt: to } }
    const order = [{ date: 'asc' as const }, { id: 'asc' as const }]
    const [plans, logs, measurements, goal, planned, byDay] = await Promise.all([
      db.workoutPlan.findMany({ where, orderBy: order, take: 101, select: planFields }),
      db.workoutLog.findMany({ where, orderBy: order, take: 101, select: logFields }),
      db.fitnessMeasurement.findMany({ where, orderBy: order, take: 101, select: measurement }),
      db.workoutGoal.findFirst({
        where: { userId, effectiveOn: { lte: from } },
        orderBy: { effectiveOn: 'desc' },
        select: { count: true },
      }),
      db.workoutPlan.count({ where }),
      db.workoutLog.groupBy({
        by: ['date'],
        where,
        _count: { _all: true },
        _sum: { duration: true },
      }),
    ])
    return {
      plans: plans.slice(0, 100).map(plan),
      logs: logs.slice(0, 100),
      measurements: measurements.slice(0, 100),
      goal: goal?.count ?? 3,
      stats: {
        planned,
        activeDays: byDay.length,
        logged: byDay.reduce((sum, row) => sum + row._count._all, 0),
        minutes: byDay.reduce((sum, row) => sum + (row._sum.duration ?? 0), 0),
      },
      truncated: plans.length > 100 || logs.length > 100 || measurements.length > 100,
    }
  }
}
