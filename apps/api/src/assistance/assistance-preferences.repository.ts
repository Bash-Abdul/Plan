import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import { MODULE_IDS } from '../users/workspace.types.js'
import { FREQUENCIES, LEVELS } from './assistance.types.js'
import type { AssistancePreferences } from './assistance.types.js'

const fields = {
  enabled: true,
  level: true,
  frequency: true,
  domains: true,
  morningAt: true,
  eveningAt: true,
  weeklyDay: true,
  weeklyAt: true,
  monthly: true,
  checkInAt: true,
  stockThreshold: true,
  quietStart: true,
  quietEnd: true,
  inApp: true,
  email: true,
  emailBriefings: true,
  detailedEmailBriefings: true,
  emailDeadlines: true,
  emailPayments: true,
  push: true,
} as const

function view(
  row: Omit<AssistancePreferences, 'level' | 'frequency' | 'domains'> & {
    level: string
    frequency: string
    domains: string[]
  },
): AssistancePreferences {
  return {
    ...row,
    level: LEVELS.find((level) => level === row.level) ?? 'balanced',
    frequency: FREQUENCIES.find((frequency) => frequency === row.frequency) ?? 'as-needed',
    domains: MODULE_IDS.filter((id) => row.domains.includes(id)),
  }
}

@Injectable()
export class AssistancePreferencesRepository {
  constructor(private readonly db: Database) {}

  async find(userId: string): Promise<AssistancePreferences | null> {
    const row = await this.db.persistence.assistancePreference.findUnique({
      where: { userId },
      select: fields,
    })
    return row && view(row)
  }

  async dismissIntroduction(userId: string, settings: AssistancePreferences): Promise<void> {
    await this.db.persistence.assistancePreference.createMany({
      data: { userId, ...settings },
      skipDuplicates: true,
    })
  }

  async save(userId: string, preferences: AssistancePreferences): Promise<AssistancePreferences> {
    const data = { ...preferences, scanAt: preferences.enabled ? new Date() : null }
    return view(
      await this.db.persistence.assistancePreference.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
        select: fields,
      }),
    )
  }
}
