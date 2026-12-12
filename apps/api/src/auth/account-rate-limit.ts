import { HttpException, HttpStatus, Injectable } from '@nestjs/common'
import type { Response } from 'express'

const WINDOW_MS = 60_000
const MAX_KEYS = 20_000
const LIMITS = { read: 240, write: 90, reminder: 12, inbox: 120, accountData: 8 } as const
export type AccountPolicy = keyof typeof LIMITS

@Injectable()
export class AccountRateLimit {
  private readonly buckets = new Map<string, { count: number; resets: number }>()
  private sweepAt = 0

  enforce(accountId: string, policy: AccountPolicy, response: Response, now = Date.now()): void {
    if (now >= this.sweepAt) {
      this.sweepAt = now + WINDOW_MS
      for (const [key, bucket] of this.buckets) if (bucket.resets <= now) this.buckets.delete(key)
    }
    const key = policy + ':' + accountId
    let bucket = this.buckets.get(key)
    if (!bucket || bucket.resets <= now) {
      if (!bucket && this.buckets.size >= MAX_KEYS) return this.reject(response, WINDOW_MS)
      bucket = { count: 0, resets: now + WINDOW_MS }
      this.buckets.set(key, bucket)
    }
    if (bucket.count >= LIMITS[policy]) return this.reject(response, bucket.resets - now)
    bucket.count += 1
  }

  private reject(response: Response, waitMs: number): never {
    response.setHeader('Retry-After', Math.ceil(waitMs / 1000))
    throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS)
  }
}
