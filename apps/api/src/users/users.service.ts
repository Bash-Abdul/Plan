import type { ModuleIdentifier } from './workspace.types.js'
import { BadRequestException, Injectable } from '@nestjs/common'
import { UsersRepository } from './users.repository.js'
import type { ReplaceModules, UpdatePreferences } from './workspace.dto.js'
import { DEFAULT_PREFERENCES, LIFE_SPACE_IDS, MODULE_IDS } from './workspace.types.js'
import type {
  LifeSpaceId,
  LifeSpacePreferences,
  Preferences,
  WorkspaceConfiguration,
  WorkspaceModuleSetting,
} from './workspace.types.js'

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
  constructor(private readonly repository: UsersRepository) {}

  async getPreferences(userId: string): Promise<Preferences> {
    return (await this.repository.preferences(userId)) ?? { ...DEFAULT_PREFERENCES }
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
    return this.repository.savePreferences(userId, settings)
  }

  completeOnboarding(userId: string): Promise<Preferences> {
    return this.repository.atomically(async () => {
      const preferences = await this.repository.finishOnboarding(userId, new Date())
      await this.repository.addMissingModules(userId)
      return preferences
    })
  }

  moduleVisibility(
    userId: string,
    id: ModuleIdentifier,
  ): Promise<{ enabled: boolean; visibilityChangedAt: Date | null }> {
    return this.repository.moduleVisibility(userId, id)
  }

  async getLifeSpaces(userId: string): Promise<LifeSpacePreferences> {
    const visible = (await this.repository.visibleLifeSpaces(userId)) ?? LIFE_SPACE_IDS
    return {
      visible: visible.filter((id): id is LifeSpaceId =>
        LIFE_SPACE_IDS.some((known) => known === id),
      ),
    }
  }

  async updateLifeSpaces(userId: string, visible: LifeSpaceId[]): Promise<LifeSpacePreferences> {
    await this.repository.setVisibleLifeSpaces(userId, visible)
    return { visible }
  }

  async getModules(userId: string): Promise<WorkspaceConfiguration> {
    const modules = await this.repository.modules(userId)
    return {
      modules: modules.length
        ? modules
        : MODULE_IDS.map((moduleId) => ({ moduleId, enabled: true, displayLabel: null })),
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
    await this.repository.atomically(() => this.repository.replaceModules(userId, settings))
    return { modules: settings }
  }
}
