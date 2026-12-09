import { BadRequestException, Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import type { ModuleId } from '../generated/prisma/enums.js'
import type { ReplaceModules, UpdatePreferences } from './workspace.dto.js'
import { DEFAULT_PREFERENCES, MODULE_IDS } from './workspace.types.js'
import type {
  ModuleIdentifier,
  Preferences,
  WorkspaceConfiguration,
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

function canonicalTimezone(value: string): string {
  if (!/^[+-]/.test(value)) {
    try {
      return new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone
    } catch {
      // Fall through to the public validation error.
    }
  }
  throw new BadRequestException('timezone must be a named IANA timezone')
}

function canonicalLocale(value: string): string {
  try {
    return new Intl.Locale(value).toString()
  } catch {
    throw new BadRequestException('locale must be a valid BCP 47 language tag')
  }
}

function normalizeLabel(value?: string | null): string | null {
  if (value == null) return null
  const label = value.trim().normalize('NFC')
  if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(label) || /[\p{Cc}\p{Bidi_Control}]/u.test(label)) {
    throw new BadRequestException('displayLabel must be visible text without control characters')
  }
  return label
}

@Injectable()
export class UsersService {
  constructor(private readonly db: Database) {}

  async getPreferences(userId: string): Promise<Preferences> {
    const row = await this.db.client.userPreference.findUnique({
      where: { userId },
      select: PREFERENCE_FIELDS,
    })
    return row ? serializePreferences(row) : { ...DEFAULT_PREFERENCES }
  }

  async updatePreferences(userId: string, input: UpdatePreferences): Promise<Preferences> {
    const { timezone, locale, ...rest } = input
    if (Object.values(input).every((value) => value === undefined))
      return this.getPreferences(userId)
    const settings = {
      ...rest,
      ...(timezone === undefined ? {} : { timezone: canonicalTimezone(timezone) }),
      ...(locale === undefined ? {} : { locale: canonicalLocale(locale) }),
    }
    const row = await this.db.client.userPreference.upsert({
      where: { userId },
      create: { userId, ...DEFAULT_PREFERENCES, ...settings },
      update: settings,
      select: PREFERENCE_FIELDS,
    })
    return serializePreferences(row)
  }

  async completeOnboarding(userId: string): Promise<Preferences> {
    const client = this.db.client
    const row = await client.$transaction(async (transaction) => {
      await transaction.userPreference.createMany({
        data: { userId, ...DEFAULT_PREFERENCES },
        skipDuplicates: true,
      })
      await transaction.userPreference.updateMany({
        where: { userId, onboardingCompletedAt: null },
        data: { onboardingCompletedAt: new Date() },
      })
      // The same module lock order as replacement avoids conflicting row acquisition.
      await transaction.workspaceModule.createMany({
        data: MODULE_IDS.map((id, position) => ({
          userId,
          moduleId: databaseModuleId(id),
          position,
        })),
        skipDuplicates: true,
      })
      return transaction.userPreference.findUniqueOrThrow({
        where: { userId },
        select: PREFERENCE_FIELDS,
      })
    })
    return serializePreferences(row)
  }

  async getModules(userId: string): Promise<WorkspaceConfiguration> {
    const rows = await this.db.client.workspaceModule.findMany({
      where: { userId },
      orderBy: { position: 'asc' },
      select: { moduleId: true, enabled: true, displayLabel: true },
    })
    if (!rows.length) {
      return {
        modules: MODULE_IDS.map((moduleId) => ({ moduleId, enabled: true, displayLabel: null })),
      }
    }
    return {
      modules: rows.map((row) => ({
        ...row,
        moduleId: row.moduleId === 'self_care' ? 'self-care' : row.moduleId,
      })),
    }
  }

  async replaceModules(
    userId: string,
    { modules }: ReplaceModules,
  ): Promise<WorkspaceConfiguration> {
    const ids = new Set(modules.map((module) => module.moduleId))
    const complete = ids.size === MODULE_IDS.length && MODULE_IDS.every((id) => ids.has(id))
    if (!complete || modules.length !== MODULE_IDS.length) {
      throw new BadRequestException('Include each module identifier exactly once')
    }
    const settings: WorkspaceModuleSetting[] = modules.map(
      ({ moduleId, enabled, displayLabel }) => ({
        moduleId,
        enabled,
        displayLabel: normalizeLabel(displayLabel),
      }),
    )
    const writes = settings.map((settings, position) => ({ ...settings, position }))
    writes.sort(
      (left, right) => MODULE_IDS.indexOf(left.moduleId) - MODULE_IDS.indexOf(right.moduleId),
    )
    const client = this.db.client
    await client.$transaction(
      writes.map(({ moduleId: id, ...data }) => {
        const moduleId = databaseModuleId(id)
        return client.workspaceModule.upsert({
          where: { userId_moduleId: { userId, moduleId } },
          create: { userId, moduleId, ...data },
          update: data,
        })
      }),
    )
    return { modules: settings }
  }
}
