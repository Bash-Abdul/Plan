import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import type { PendingReminderDelivery } from '../reminders/reminders.repository.js'

export type DeliveryState =
  'pending' | 'accepted' | 'delayed' | 'delivered' | 'bounced' | 'failed' | 'cancelled'
export type ProviderDeliveryState = Exclude<DeliveryState, 'pending' | 'cancelled'>
export interface DeliveryEvent {
  id: string
  providerId: string
  state: ProviderDeliveryState
  eventAt: Date
}
interface EmailDeliveryRecord {
  id: string
  state: DeliveryState
  delivery: PendingReminderDelivery & {
    reminder: PendingReminderDelivery['reminder'] & {
      user: { email: string; emailVerified: boolean }
    }
  }
}

@Injectable()
export class EmailDeliveriesRepository {
  constructor(private readonly db: Database) {}

  atomically<T>(operation: () => Promise<T>): Promise<T> {
    return this.db.transaction(operation)
  }

  async create(deliveryId: string): Promise<string> {
    const operation = await this.db.persistence.emailDelivery.upsert({
      where: { deliveryId },
      create: { deliveryId },
      update: {},
      select: { id: true },
    })
    return operation.id
  }

  get(id: string): Promise<EmailDeliveryRecord | null> {
    return this.db.persistence.emailDelivery.findUnique({
      where: { id },
      include: {
        delivery: {
          include: {
            reminder: { include: { user: { select: { email: true, emailVerified: true } } } },
          },
        },
      },
    })
  }

  async mark(id: string, state: DeliveryState, providerId?: string): Promise<void> {
    await this.db.persistence.emailDelivery.updateMany({
      where: { id, state: 'pending' },
      data: { state, providerId },
    })
  }

  async acceptAssistance(id: string, providerId: string, now: Date): Promise<void> {
    await this.db.persistence.assistanceDispatch.updateMany({
      where: { id, channel: 'email', finishedAt: null },
      data: { finishedAt: now, emailState: 'accepted', emailProviderId: providerId },
    })
  }

  async failAssistance(id: string, now: Date): Promise<void> {
    await this.db.persistence.assistanceDispatch.updateMany({
      where: { id, channel: 'email', finishedAt: null },
      data: { finishedAt: now, emailState: 'failed' },
    })
  }

  async lockProvider(providerId: string): Promise<void> {
    await this.db.persistence
      .$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${providerId}, 0))`
  }

  async recordEvent(event: DeliveryEvent): Promise<boolean> {
    const result = await this.db.persistence.emailWebhookEvent.createMany({
      data: event,
      skipDuplicates: true,
    })
    return result.count > 0
  }

  latestEvent(providerId: string): Promise<DeliveryEvent | null> {
    const db = this.db.persistence.emailWebhookEvent
    return db
      .findFirst({
        where: {
          providerId,
          state: { in: ['accepted', 'delayed', 'delivered', 'bounced', 'failed'] },
        },
        orderBy: [{ eventAt: 'desc' }, { id: 'desc' }],
      })
      .then((event) => {
        if (!event || event.state === 'pending' || event.state === 'cancelled') return null
        return { ...event, state: event.state }
      })
  }

  async applyEvent(event: DeliveryEvent): Promise<void> {
    await this.db.persistence.emailDelivery.updateMany({
      where: {
        providerId: event.providerId,
        OR: [{ eventAt: null }, { eventAt: { lt: event.eventAt } }],
      },
      data: { state: event.state, eventAt: event.eventAt },
    })
    await this.db.persistence.assistanceDispatch.updateMany({
      where: {
        emailProviderId: event.providerId,
        OR: [{ emailEventAt: null }, { emailEventAt: { lt: event.eventAt } }],
      },
      data: { emailState: event.state, emailEventAt: event.eventAt },
    })
  }
}
