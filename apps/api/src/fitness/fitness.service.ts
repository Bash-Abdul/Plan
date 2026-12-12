import { AssistanceWakeupService } from '../assistance/assistance-wakeup.service.js'
import { Injectable, NotFoundException } from '@nestjs/common'
import { requireDate, requiredText, requireRange } from '../planner/dates.js'
import type { MeasurementInput, WriteWorkout } from './fitness.dto.js'
import { FitnessRepository } from './fitness.repository.js'
import type {
  DailyWorkouts,
  TrainingPeriod,
  Workout,
  WorkoutLog,
  WorkoutPlan,
} from './fitness.types.js'

function normalize(input: WriteWorkout): Workout {
  return {
    title: requiredText(input.title),
    date: requireDate(input.date),
    time: input.time ?? null,
    category: input.category?.trim() || null,
    duration: input.duration,
    note: input.note?.trim() || null,
  }
}

@Injectable()
export class FitnessService {
  constructor(
    private readonly repository: FitnessRepository,
    private readonly wakeup: AssistanceWakeupService,
  ) {}

  period(userId: string, from: string, to: string): Promise<TrainingPeriod> {
    requireRange(from, to, 31)
    return this.repository.period(userId, from, to)
  }

  dailyWorkouts(userId: string, date: string): Promise<DailyWorkouts> {
    return this.repository.dailyWorkouts(userId, requireDate(date))
  }

  async scheduled(
    userId: string,
    from: string,
    to: string,
  ): Promise<{ items: WorkoutPlan[]; truncated: boolean }> {
    requireRange(from, to)
    const plans = await this.repository.scheduled(userId, from, to)
    return { items: plans.slice(0, 300), truncated: plans.length > 300 }
  }

  async plan(userId: string, id: string): Promise<WorkoutPlan> {
    const result = await this.repository.plan(userId, id)
    if (!result) throw new NotFoundException('Workout plan not found')
    return result
  }

  create(userId: string, input: WriteWorkout): Promise<WorkoutPlan> {
    const plan = normalize(input)
    return this.repository.atomically(async () => {
      const created = await this.repository.createPlan(userId, plan)
      if (plan.time) await this.wakeup.changed(userId, 'fitness')
      return created
    })
  }

  async replace(userId: string, id: string, input: WriteWorkout): Promise<void> {
    const plan = normalize(input)
    await this.repository.atomically(async () => {
      if (!(await this.repository.editPlan(userId, id, plan)))
        throw new NotFoundException('Workout plan not found')
      if (plan.time) await this.wakeup.changed(userId, 'fitness')
    })
  }

  async remove(userId: string, id: string): Promise<void> {
    if (!(await this.repository.removePlan(userId, id)))
      throw new NotFoundException('Workout plan not found')
  }

  complete(userId: string, id: string, date: string): Promise<WorkoutLog> {
    return this.repository.atomically(async () => {
      if (!(await this.repository.lockPlan(userId, id)))
        throw new NotFoundException('Workout plan not found')
      const { title, category, time, duration, note } = await this.plan(userId, id)
      return this.repository.saveLog(
        userId,
        { title, category, time, duration, note, date: requireDate(date) },
        id,
      )
    })
  }

  log(userId: string, input: WriteWorkout): Promise<WorkoutLog> {
    return this.repository.saveLog(userId, normalize(input))
  }

  async removeLog(userId: string, id: string): Promise<void> {
    if (!(await this.repository.removeLog(userId, id)))
      throw new NotFoundException('Workout log not found')
  }

  async measurement(userId: string, input: MeasurementInput, id?: string): Promise<void> {
    const saved = await this.repository.measurement(
      userId,
      {
        date: requireDate(input.date),
        name: requiredText(input.name),
        unit: requiredText(input.unit),
        amount: input.amount,
      },
      id,
    )
    if (!saved) throw new NotFoundException('Fitness measurement not found')
  }

  async removeMeasurement(userId: string, id: string): Promise<void> {
    if (!(await this.repository.removeMeasurement(userId, id)))
      throw new NotFoundException('Fitness measurement not found')
  }

  goal(userId: string, date: string, count: number): Promise<void> {
    return this.repository.saveGoal(userId, requireDate(date), count)
  }
}
