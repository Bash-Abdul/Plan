import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'

export interface PushDevice {
  id: string
  endpoint: string
  auth: string
  p256dh: string
  expiresAt: Date
}

@Injectable()
export class PushRepository {
  constructor(private readonly db: Database) {}

  atomically<T>(operation: () => Promise<T>): Promise<T> {
    return this.db.transaction(operation)
  }

  async lockUser(userId: string): Promise<void> {
    await this.db.persistence.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`
  }

  owner(id: string): Promise<{ userId: string } | null> {
    return this.db.persistence.pushDevice.findUnique({ where: { id }, select: { userId: true } })
  }

  async ownsActive(userId: string, id: string, now: Date): Promise<boolean> {
    return Boolean(
      await this.db.persistence.pushDevice.findUnique({
        where: { id, userId, expiresAt: { gt: now } },
        select: { id: true },
      }),
    )
  }

  async register(userId: string, device: PushDevice): Promise<boolean> {
    const { count } = await this.db.persistence.pushDevice.createMany({
      data: { ...device, userId },
      skipDuplicates: true,
    })
    if (count > 0) return true
    const updated = await this.db.persistence.pushDevice.updateMany({
      where: { id: device.id, userId },
      data: device,
    })
    return updated.count > 0
  }

  count(userId: string, now: Date): Promise<number> {
    return this.db.persistence.pushDevice.count({ where: { userId, expiresAt: { gt: now } } })
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.db.persistence.pushDevice.deleteMany({ where: { userId, id } })
  }

  async removeExpired(userId: string, now: Date): Promise<void> {
    await this.db.persistence.pushDevice.deleteMany({ where: { userId, expiresAt: { lte: now } } })
  }

  pendingDevices(userId: string, dispatchId: string, now: Date): Promise<PushDevice[]> {
    return this.db.persistence.pushDevice.findMany({
      where: { userId, expiresAt: { gt: now }, receipts: { none: { dispatchId } } },
      select: { id: true, endpoint: true, auth: true, p256dh: true, expiresAt: true },
      orderBy: { id: 'asc' },
      take: 10,
    })
  }

  async record(dispatchId: string, deviceId: string): Promise<void> {
    // A browser may sign out while its request is in flight.
    await this.db.persistence.$executeRaw`
      INSERT INTO "PushReceipt" ("dispatchId", "deviceId")
      SELECT d.id, p.id FROM "AssistanceDispatch" d JOIN "PushDevice" p ON d."userId" = p."userId"
      WHERE d.id = ${dispatchId}::uuid AND p.id = ${deviceId}
      ON CONFLICT DO NOTHING
    `
  }
}
