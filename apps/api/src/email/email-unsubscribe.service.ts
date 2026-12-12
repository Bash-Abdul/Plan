import { createHmac, timingSafeEqual } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import { ENV } from '../config/environment.js'
import type { Environment } from '../config/environment.js'
import { API_PREFIX } from '../http/api-paths.js'
import { EmailUnsubscribeRepository } from './email-unsubscribe.repository.js'
import type { OptionalEmailScope } from './email-unsubscribe.repository.js'

const TOKEN = /^(assistance|reminder)\.([0-9a-f-]{36})\.([A-Za-z0-9_-]{43})$/
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/

@Injectable()
export class EmailUnsubscribeService {
  constructor(
    @Inject(ENV) private readonly env: Environment,
    private readonly repository: EmailUnsubscribeRepository,
  ) {}

  private signature(scope: OptionalEmailScope, id: string): string {
    return createHmac('sha256', this.env.secret)
      .update('dayfold:planner-email-unsubscribe:v1:' + scope + ':' + id)
      .digest('base64url')
  }

  url(scope: OptionalEmailScope, id: string): string {
    return (
      this.env.baseUrl +
      '/' +
      API_PREFIX +
      '/email/unsubscribe/' +
      scope +
      '.' +
      id +
      '.' +
      this.signature(scope, id)
    )
  }

  private parse(token: string): { scope: OptionalEmailScope; id: string } | null {
    const [, scope, id, given] = TOKEN.exec(token) ?? []
    if ((scope !== 'assistance' && scope !== 'reminder') || !UUID.test(id) || !given) return null
    return timingSafeEqual(Buffer.from(this.signature(scope, id)), Buffer.from(given))
      ? { scope, id }
      : null
  }

  canConfirm(token: string): boolean {
    return this.parse(token) !== null
  }

  async unsubscribe(token: string): Promise<void> {
    const input = this.parse(token)
    if (input) await this.repository.turnOff(input.scope, input.id)
  }
}
