import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import type { AssistanceCandidate } from './assistance.types.js'

type Channel = 'email' | 'push'

interface Dispatch {
  userId: string
  key: string
  expiresAt: Date
  finishedAt: Date | null
  user: { email: string; emailVerified: boolean }
}

@Injectable()
export class AssistanceDispatchRepository {
  constructor(private readonly db: Database) {}

  async reserve(candidate: AssistanceCandidate, channel: Channel): Promise<string | undefined> {
    const { userId, key, expiresAt } = candidate
    const [row] = await this.db.persistence.assistanceDispatch.createManyAndReturn({
      data: { userId, key, channel, expiresAt },
      skipDuplicates: true,
      select: { id: true },
    })
    return row?.id
  }

  async reserved(userId: string, channel: Channel, keys: string[]): Promise<Set<string>> {
    if (!keys.length) return new Set()
    const rows = await this.db.persistence.assistanceDispatch.findMany({
      where: { userId, channel, key: { in: keys } },
      select: { key: true },
    })
    return new Set(rows.map(({ key }) => key))
  }

  async groupReserved(
    userId: string,
    channel: Channel,
    kind: string,
    dayStart: Date,
  ): Promise<boolean> {
    return Boolean(
      await this.db.persistence.assistanceDispatch.findFirst({
        where: { userId, channel, key: { startsWith: kind + ':' }, expiresAt: { gt: dayStart } },
        select: { id: true },
      }),
    )
  }

  get(id: string, channel: Channel): Promise<Dispatch | null> {
    return this.db.persistence.assistanceDispatch.findUnique({
      where: { id, channel },
      select: {
        userId: true,
        key: true,
        expiresAt: true,
        finishedAt: true,
        user: { select: { email: true, emailVerified: true } },
      },
    })
  }

  async finish(id: string, now: Date): Promise<void> {
    await this.db.persistence.assistanceDispatch.updateMany({
      where: { id, finishedAt: null },
      data: { finishedAt: now },
    })
  }
}
