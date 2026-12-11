import { BadRequestException, Injectable } from '@nestjs/common'
import { isISO8601 } from 'class-validator'
import { EmailDeliveriesRepository } from './email-deliveries.repository.js'
import type { ProviderDeliveryState } from './email-deliveries.repository.js'
import { EmailTransport } from './email-transport.js'

const eventStates = new Map<string, ProviderDeliveryState>([
  ['email.sent', 'accepted'],
  ['email.delivery_delayed', 'delayed'],
  ['email.delivered', 'delivered'],
  ['email.bounced', 'bounced'],
  ['email.complained', 'bounced'],
  ['email.failed', 'failed'],
  ['email.suppressed', 'failed'],
])

@Injectable()
export class EmailWebhookService {
  constructor(
    private readonly transport: EmailTransport,
    private readonly repository: EmailDeliveriesRepository,
  ) {}

  async accept(
    payload: string,
    headers: { id: string; timestamp: string; signature: string },
  ): Promise<void> {
    let event: unknown
    try {
      event = this.transport.verifyWebhook(payload, headers)
    } catch {
      throw new BadRequestException('Invalid webhook signature')
    }
    if (!event || typeof event !== 'object' || !('type' in event) || typeof event.type !== 'string')
      throw new BadRequestException('Invalid webhook payload')
    const state = eventStates.get(event.type)
    if (!state) return
    if (
      !('created_at' in event) ||
      typeof event.created_at !== 'string' ||
      !isISO8601(event.created_at, { strict: true, strictSeparator: true }) ||
      !('data' in event) ||
      !event.data ||
      typeof event.data !== 'object' ||
      !('email_id' in event.data) ||
      typeof event.data.email_id !== 'string' ||
      !/^[\w-]{1,120}$/.test(event.data.email_id)
    )
      throw new BadRequestException('Invalid delivery event')
    const update = {
      id: headers.id,
      providerId: event.data.email_id,
      state,
      eventAt: new Date(event.created_at),
    }
    if (!Number.isFinite(update.eventAt.getTime()))
      throw new BadRequestException('Invalid delivery event time')
    await this.repository.atomically(async () => {
      await this.repository.lockProvider(update.providerId)
      if (await this.repository.recordEvent(update)) await this.repository.applyEvent(update)
    })
  }
}
