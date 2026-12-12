import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common'
import { APIError } from 'better-auth/api'
import { AUTH } from '../auth/auth.factory.js'
import type { Auth } from '../auth/auth.factory.js'
import {
  ACCOUNT_EXPORT_COLLECTION_LIMIT,
  ACCOUNT_EXPORT_NOTE_LIMIT,
  AccountDataRepository,
} from './account-data.repository.js'

const MAX_EXPORT_BYTES = 16 * 1024 * 1024

@Injectable()
export class AccountDataService {
  constructor(
    private readonly repository: AccountDataRepository,
    @Inject(AUTH) private readonly auth: Auth,
  ) {}

  async export(userId: string): Promise<string> {
    const data = await this.repository.snapshot(userId)
    if (!data) throw new NotFoundException('Account unavailable')
    for (const [key, value] of Object.entries(data)) {
      const limit =
        key === 'notebookPages' ? ACCOUNT_EXPORT_NOTE_LIMIT : ACCOUNT_EXPORT_COLLECTION_LIMIT
      if (Array.isArray(value) && value.length > limit)
        throw new PayloadTooLargeException('The account export exceeds the download limit')
    }
    const json = JSON.stringify(
      { format: 'dayfold.account', version: 1, exportedAt: new Date().toISOString(), data },
      (_, value: unknown) => (typeof value === 'bigint' ? value.toString() : value),
    )
    if (Buffer.byteLength(json, 'utf8') > MAX_EXPORT_BYTES)
      throw new PayloadTooLargeException('The account export exceeds the download limit')
    return json
  }

  async delete(userId: string, headers: Headers, password: string): Promise<void> {
    try {
      const result = await this.auth.api.verifyPassword({ headers, body: { password } })
      if (!result.status) throw new ForbiddenException('Password verification failed')
    } catch (error) {
      if (
        error instanceof APIError &&
        ['BAD_REQUEST', 'UNAUTHORIZED', 'FORBIDDEN'].includes(String(error.status))
      )
        throw new ForbiddenException('Password verification failed')
      throw error
    }
    await this.repository.atomically(() => this.repository.remove(userId))
  }
}
