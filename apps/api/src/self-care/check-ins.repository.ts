import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import type { CheckIn } from './check-ins.dto.js'

const fields = { date: true, mood: true, energy: true, water: true } as const

@Injectable()
export class CheckInsRepository {
  constructor(private readonly database: Database) {}

  range(userId: string, from: string, to: string): Promise<CheckIn[]> {
    return this.database.persistence.careCheckIn.findMany({
      where: { userId, date: { gte: from, lt: to } },
      orderBy: { date: 'desc' },
      select: fields,
    })
  }

  async save(userId: string, checkIn: CheckIn): Promise<void> {
    const { date, ...metrics } = checkIn
    await this.database.persistence.careCheckIn.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date, ...metrics },
      update: metrics,
    })
  }

  async updateMetrics(
    userId: string,
    date: string,
    metrics: Partial<Omit<CheckIn, 'date'>>,
  ): Promise<void> {
    const { mood, energy, water } = metrics
    await this.database.persistence.$executeRaw`
      INSERT INTO "CareCheckIn" ("userId", date, mood, energy, water)
      VALUES (${userId}, ${date}, ${mood ?? null}, ${energy ?? null}, ${water ?? null})
      ON CONFLICT ("userId", date) DO UPDATE SET
        mood = CASE WHEN ${mood !== undefined} THEN EXCLUDED.mood ELSE "CareCheckIn".mood END,
        energy = CASE WHEN ${energy !== undefined} THEN EXCLUDED.energy ELSE "CareCheckIn".energy END,
        water = CASE WHEN ${water !== undefined} THEN EXCLUDED.water ELSE "CareCheckIn".water END
    `
  }

  async delete(userId: string, date: string): Promise<void> {
    await this.database.persistence.careCheckIn.deleteMany({ where: { userId, date } })
  }
}
