import { Inject, Injectable } from '@nestjs/common'
import { sendNotification, WebPushError } from 'web-push'
import { ENV } from '../config/environment.js'
import type { Environment } from '../config/environment.js'
import type { PushDevice } from './push.repository.js'

type PushResult = 'accepted' | 'invalid' | 'rejected' | 'retry'

@Injectable()
export class PushTransport {
  private readonly captured: { dispatchId: string; deviceId: string }[] = []

  constructor(@Inject(ENV) private readonly env: Environment) {}

  async send(device: PushDevice, dispatchId: string, ttl: number): Promise<PushResult> {
    if (!this.env.push) return 'rejected'
    if (this.env.mode !== 'production') {
      this.captured.push({ dispatchId, deviceId: device.id })
      if (this.captured.length > 100) this.captured.shift()
      return 'accepted'
    }
    try {
      await sendNotification(
        { endpoint: device.endpoint, keys: { auth: device.auth, p256dh: device.p256dh } },
        JSON.stringify({ id: dispatchId }),
        { vapidDetails: this.env.push, TTL: ttl, urgency: 'normal', timeout: 4000 },
      )
      return 'accepted'
    } catch (error) {
      if (!(error instanceof WebPushError)) return 'retry'
      const { statusCode } = error
      if (statusCode === 404 || statusCode === 410) return 'invalid'
      return statusCode === 429 || statusCode >= 500 ? 'retry' : 'rejected'
    }
  }

  testMessages(): readonly { dispatchId: string; deviceId: string }[] {
    return this.captured.slice()
  }
}
