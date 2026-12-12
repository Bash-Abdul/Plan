import type { Logger } from 'pino'
import { API_LOGGER } from '../http/request-logging.js'
import { createHash, ECDH } from 'node:crypto'
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common'
import { ENV } from '../config/environment.js'
import type { Environment } from '../config/environment.js'
import type { PushSubscriptionInput } from './push.dto.js'
import { PushRepository } from './push.repository.js'
import { PushTransport } from './push-transport.js'

const MAX_DEVICES = 10
const DEVICE_LIFETIME = 365 * 24 * 60 * 60 * 1000
const PUSH_HOSTS = new Set([
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
])

function pushEndpoint(value: string): string {
  const url = URL.parse(value)
  if (
    !url ||
    url.protocol !== 'https:' ||
    url.port ||
    url.username ||
    url.password ||
    url.hash ||
    url.pathname === '/' ||
    !PUSH_HOSTS.has(url.hostname)
  )
    throw new BadRequestException('Unsupported push subscription endpoint')
  return url.href
}

function validateDeviceKeys(auth: string, p256dh: string): void {
  try {
    const secret = Buffer.from(auth, 'base64url')
    const key = Buffer.from(p256dh, 'base64url')
    if (
      secret.length === 16 &&
      secret.toString('base64url') === auth &&
      key.length === 65 &&
      key[0] === 4 &&
      key.toString('base64url') === p256dh
    ) {
      ECDH.convertKey(key, 'prime256v1')
      return
    }
  } catch {
    // Invalid points must not echo key material.
  }
  throw new BadRequestException('Invalid push subscription keys')
}

@Injectable()
export class PushService {
  constructor(
    @Inject(ENV) private readonly env: Environment,
    @Inject(API_LOGGER) private readonly logger: Logger,
    private readonly repository: PushRepository,
    private readonly transport: PushTransport,
  ) {}

  configuration(): { publicKey: string | null } {
    return { publicKey: this.env.push?.publicKey ?? null }
  }

  async subscribe(
    userId: string,
    input: PushSubscriptionInput,
    now = new Date(),
  ): Promise<{ id: string }> {
    if (!this.env.push) throw new ServiceUnavailableException('Browser push is unavailable')
    const endpoint = pushEndpoint(input.endpoint)
    validateDeviceKeys(input.auth, input.p256dh)
    const latest = now.getTime() + DEVICE_LIFETIME
    const expiresAt = new Date(Math.min(input.expirationTime ?? latest, latest))
    if (expiresAt <= now) throw new BadRequestException('This browser subscription has expired')
    const id = createHash('sha256').update(endpoint).digest('hex')
    return this.repository.atomically(async () => {
      await this.repository.lockUser(userId)
      await this.repository.removeExpired(userId, now)
      const existing = await this.repository.owner(id)
      if (!existing && (await this.repository.count(userId, now)) >= MAX_DEVICES)
        throw new ConflictException('Remove a browser subscription before adding another')
      if (
        !(await this.repository.register(userId, {
          id,
          endpoint,
          expiresAt,
          auth: input.auth,
          p256dh: input.p256dh,
        }))
      )
        throw new ConflictException('Create a new subscription on this browser')
      return { id }
    })
  }

  async owns(userId: string, id: string): Promise<{ registered: boolean }> {
    return { registered: await this.repository.ownsActive(userId, id, new Date()) }
  }

  remove(userId: string, id: string): Promise<void> {
    return this.repository.remove(userId, id)
  }

  async canSend(userId: string, now: Date): Promise<boolean> {
    return Boolean(this.env.push && (await this.repository.count(userId, now)))
  }

  async deliver(userId: string, dispatchId: string, expiresAt: Date, now: Date): Promise<void> {
    if (!this.env.push) return
    const ttl = Math.min(300, Math.floor((expiresAt.getTime() - now.getTime()) / 1000))
    if (ttl < 1) return
    await this.repository.removeExpired(userId, now)
    const devices = await this.repository.pendingDevices(userId, dispatchId, now)
    const outcomes = await Promise.all(
      devices.map(async (device) => {
        // Check the endpoint again before contacting its provider.
        pushEndpoint(device.endpoint)
        const result = await this.transport.send(device, dispatchId, ttl)
        if (result === 'invalid') await this.repository.remove(userId, device.id)
        if (result === 'accepted' || result === 'rejected')
          await this.repository.record(dispatchId, device.id)
        return result
      }),
    )
    const counts = { accepted: 0, invalid: 0, rejected: 0, retry: 0 }
    for (const outcome of outcomes) counts[outcome] += 1
    this.logger.info({ provider: 'push', ...counts }, 'Push device outcomes')
    if (outcomes.includes('retry')) throw new Error('Browser push provider temporarily unavailable')
  }
}
