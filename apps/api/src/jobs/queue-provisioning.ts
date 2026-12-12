import type { PgBoss } from 'pg-boss'
import { JOBS } from './job-payloads.js'

const FAILED_QUEUE = 'dayfold-failed'

export async function provisionQueues(
  boss: PgBoss,
  retentionSeconds: number,
  { updateExisting = false }: { updateExisting?: boolean } = {},
): Promise<void> {
  const retention = { retentionSeconds, deleteAfterSeconds: retentionSeconds }
  await boss.createQueue(FAILED_QUEUE, { retryLimit: 0, ...retention })
  for (const name of JOBS) {
    await boss.createQueue(name, {
      expireInSeconds: 60,
      retryLimit: 4,
      retryDelay: 10,
      retryBackoff: true,
      retryDelayMax: 300,
      deadLetter: FAILED_QUEUE,
      ...retention,
    })
  }
  if (updateExisting) {
    for (const name of [FAILED_QUEUE, ...JOBS]) {
      await boss.updateQueue(name, retention)
    }
  }
}
