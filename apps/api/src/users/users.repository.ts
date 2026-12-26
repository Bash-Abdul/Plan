import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import type { ModuleId } from '../generated/prisma/enums.js'
import { DEFAULT_PREFERENCES, MODULE_IDS } from './workspace.types.js'
import type {
  LifeSpaceId,
  ModuleIdentifier,
  Preferences,
  WorkspaceModuleSetting,
} from './workspace.types.js'

const PREFERENCE_FIELDS = {
  timezone: true,
  locale: true,
  currency: true,
  theme: true,
  firstDayOfWeek: true,
  onboardingCompletedAt: true,
} as const

function databaseModuleId(id: ModuleIdentifier): ModuleId {
  return id === 'self-care' ? 'self_care' : id
}

function serializePreferences(
  row: Omit<Preferences, 'onboardingCompletedAt'> & {
    onboardingCompletedAt: Date | null
  },
): Preferences {
  return { ...row, onboardingCompletedAt: row.onboardingCompletedAt?.toISOString() ?? null }
}

@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}

  atomically<T>(operation: () => Promise<T>): Promise<T> {
    return this.db.transaction(operation)
  }

  async preferences(userId: string): Promise<Preferences | null> {
    const row = await this.db.persistence.userPreference.findUnique({
      where: { userId },
      select: PREFERENCE_FIELDS,
    })
    return row && serializePreferences(row)
  }

  async savePreferences(
    userId: string,
    settings: Partial<Omit<Preferences, 'onboardingCompletedAt'>>,
  ): Promise<Preferences> {
    const row = await this.db.persistence.userPreference.upsert({
      where: { userId },
      create: { userId, ...DEFAULT_PREFERENCES, ...settings },
      update: settings,
      select: PREFERENCE_FIELDS,
    })
    return serializePreferences(row)
  }

  async visibleLifeSpaces(userId: string): Promise<string[] | undefined> {
    const preference = await this.db.persistence.userPreference.findUnique({
      where: { userId },
      select: { visibleLifeSpaces: true },
    })
    return preference?.visibleLifeSpaces
  }

  async setVisibleLifeSpaces(userId: string, visibleLifeSpaces: LifeSpaceId[]): Promise<void> {
    await this.db.persistence.userPreference.upsert({
      where: { userId },
      create: { userId, ...DEFAULT_PREFERENCES, visibleLifeSpaces },
      update: { visibleLifeSpaces },
      select: { userId: true },
    })
  }

  async finishOnboarding(userId: string, completedAt: Date): Promise<Preferences> {
    const client = this.db.persistence
    await client.userPreference.createMany({
      data: { userId, ...DEFAULT_PREFERENCES },
      skipDuplicates: true,
    })
    const transition = await client.userPreference.updateMany({
      where: { userId, onboardingCompletedAt: null },
      data: { onboardingCompletedAt: completedAt },
    })
    if (transition.count) {
      await client.assistancePreference.createMany({
        data: {
          userId,
          morningAt: '08:00',
          eveningAt: '20:00',
          weeklyAt: '18:00',
          scanAt: completedAt,
        },
        skipDuplicates: true,
      })
    }
    return serializePreferences(
      await client.userPreference.findUniqueOrThrow({
        where: { userId },
        select: PREFERENCE_FIELDS,
      }),
    )
  }

  async addMissingModules(userId: string): Promise<void> {
    await this.db.persistence.workspaceModule.createMany({
      data: MODULE_IDS.map((id, position) => ({
        userId,
        moduleId: databaseModuleId(id),
        position,
      })),
      skipDuplicates: true,
    })
  }

  async modules(userId: string): Promise<WorkspaceModuleSetting[]> {
    const rows = await this.db.persistence.workspaceModule.findMany({
      where: { userId },
      orderBy: { position: 'asc' },
      select: { moduleId: true, enabled: true, displayLabel: true },
    })
    return rows.map((row) => ({
      ...row,
      moduleId: row.moduleId === 'self_care' ? 'self-care' : row.moduleId,
    }))
  }

  async moduleVisibility(
    userId: string,
    id: ModuleIdentifier,
  ): Promise<{ enabled: boolean; visibilityChangedAt: Date | null }> {
    return (
      (await this.db.persistence.workspaceModule.findUnique({
        where: { userId_moduleId: { userId, moduleId: databaseModuleId(id) } },
        select: { enabled: true, visibilityChangedAt: true },
      })) ?? { enabled: true, visibilityChangedAt: null }
    )
  }

  async replaceModules(userId: string, settings: WorkspaceModuleSetting[]): Promise<void> {
    const writes = settings.map((setting, position) => ({ ...setting, position }))
    writes.sort((a, b) => MODULE_IDS.indexOf(a.moduleId) - MODULE_IDS.indexOf(b.moduleId))
    for (const { moduleId: id, ...data } of writes) {
      const moduleId = databaseModuleId(id)
      await this.db.persistence.workspaceModule.updateMany({
        where: { userId, moduleId, enabled: { not: data.enabled } },
        data: { visibilityChangedAt: new Date() },
      })
      await this.db.persistence.workspaceModule.upsert({
        where: { userId_moduleId: { userId, moduleId } },
        create: {
          userId,
          moduleId,
          ...data,
          visibilityChangedAt: data.enabled ? null : new Date(),
        },
        update: data,
      })
    }
  }
}
