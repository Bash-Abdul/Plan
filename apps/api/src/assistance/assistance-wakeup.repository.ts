import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import type { ModuleIdentifier } from '../users/workspace.types.js'

@Injectable()
export class AssistanceWakeupRepository {
  constructor(private readonly database: Database) {}

  async enabledFor(userId: string, domain: ModuleIdentifier): Promise<boolean> {
    return Boolean(
      await this.database.persistence.assistancePreference.findFirst({
        where: {
          userId,
          enabled: true,
          domains: { has: domain },
          OR: [{ inApp: true }, { email: true }, { push: true }],
        },
        select: { userId: true },
      }),
    )
  }
}
