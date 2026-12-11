import { BadRequestException, Injectable } from '@nestjs/common'
import { requireDate, requireRange } from '../planner/dates.js'
import type { CheckIn, CheckInInput } from './check-ins.dto.js'
import { CheckInsRepository } from './check-ins.repository.js'

@Injectable()
export class CheckInsService {
  constructor(private readonly repository: CheckInsRepository) {}

  list(userId: string, from: string, to: string): Promise<CheckIn[]> {
    requireRange(from, to)
    return this.repository.range(userId, from, to)
  }

  updateMetrics(userId: string, date: string, input: CheckInInput): Promise<void> {
    requireDate(date)
    const { mood, energy, water } = input
    if (mood === undefined && energy === undefined && water === undefined)
      throw new BadRequestException('Choose a tracker value')
    return this.repository.updateMetrics(userId, date, { mood, energy, water })
  }

  save(userId: string, date: string, input: CheckInInput): Promise<void> {
    requireDate(date)
    const { mood = null, energy = null, water = null } = input
    return mood === null && energy === null && water === null
      ? this.repository.delete(userId, date)
      : this.repository.save(userId, { date, mood, energy, water })
  }
}
