import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'

export type OptionalEmailScope = 'assistance' | 'reminder'

@Injectable()
export class EmailUnsubscribeRepository {
  constructor(private readonly database: Database) {}

  async turnOff(scope: OptionalEmailScope, deliveryId: string): Promise<void> {
    const db = this.database.persistence
    if (scope === 'assistance') {
      const delivery = await db.assistanceDispatch.findUnique({
        where: { id: deliveryId, channel: 'email' },
        select: { userId: true },
      })
      if (delivery) {
        await db.assistancePreference.updateMany({
          where: { userId: delivery.userId },
          data: { email: false },
        })
      }
      return
    }
    const delivery = await db.emailDelivery.findUnique({
      where: { id: deliveryId },
      select: { delivery: { select: { reminder: { select: { userId: true } } } } },
    })
    if (delivery) {
      await db.notificationPreference.updateMany({
        where: { userId: delivery.delivery.reminder.userId },
        data: { email: false },
      })
    }
  }
}
