import { Inject, Injectable } from '@nestjs/common'
import type { BeforeApplicationShutdown, OnModuleInit } from '@nestjs/common'
import { fromPrisma, PgBoss } from 'pg-boss'
import type { SendOptions } from 'pg-boss'
import type { Logger } from 'pino'
import { ENV } from '../config/environment.js'
import type { Environment } from '../config/environment.js'
import { Database } from '../database/database.service.js'
import { failureDiagnostics } from '../http/failure-diagnostics.js'
import { API_LOGGER } from '../http/request-logging.js'
import { provisionQueues } from './queue-provisioning.js'
import { JOBS, validJobPayload } from './job-payloads.js'
import type { JobName, JobPayloads } from './job-payloads.js'

@Injectable()
export class JobQueue implements OnModuleInit, BeforeApplicationShutdown {
  private readonly boss: PgBoss

  constructor(
    @Inject(ENV) private readonly env: Environment,
    @Inject(API_LOGGER) private readonly logger: Logger,
    private readonly database: Database,
  ) {
    this.boss = new PgBoss({
      connectionString: env.databaseUrl,
      max: env.queuePoolMax,
      migrate: env.mode !== 'production',
      createSchema: env.mode !== 'production',
    })
    this.boss.on('error', (error) => logger.error(failureDiagnostics(error), 'Job queue error'))
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.boss.start()
      if (this.env.mode === 'production') {
        const queues = new Set((await this.boss.getQueues()).map(({ name }) => name))
        if (!JOBS.every((name) => queues.has(name)) || !queues.has('dayfold-failed'))
          throw new Error('Run the queue release step before starting the application')
      } else {
        await provisionQueues(this.boss, this.env.queueRetentionSeconds)
      }
    } catch (error) {
      await this.boss.stop({ graceful: false })
      throw error
    }
  }

  send<N extends JobName>(
    name: N,
    data: JobPayloads[N],
    options: Pick<
      SendOptions,
      | 'id'
      | 'startAfter'
      | 'retryLimit'
      | 'retryDelay'
      | 'singletonKey'
      | 'singletonSeconds'
      | 'singletonNextSlot'
    > = {},
  ): Promise<string | null> {
    if (!validJobPayload(name, data)) throw new Error('Invalid job payload')
    return this.boss.send(name, data, { ...options, db: fromPrisma(this.database.persistence) })
  }

  async work<N extends JobName>(
    name: N,
    handler: (payload: JobPayloads[N], lastAttempt: boolean) => Promise<void>,
  ): Promise<void> {
    await this.boss.work<
      unknown,
      void,
      { includeMetadata: true; localConcurrency: number; pollingIntervalSeconds: number }
    >(
      name,
      {
        includeMetadata: true,
        localConcurrency: name === 'reminder-sweep' ? 1 : this.env.workerConcurrency,
        pollingIntervalSeconds: 1,
      },
      async ([job]) => {
        if (!job) return
        const started = Date.now()
        const fields = {
          jobId: job.id,
          queue: name,
          attempt: job.retryCount + 1,
          readyDelayMs: Math.max(0, started - job.startAfter.getTime()),
        }
        if (!validJobPayload(name, job.data)) {
          this.logger.warn(fields, 'Invalid job payload')
          throw new Error('Invalid job payload')
        }
        try {
          await handler(job.data, job.retryCount >= job.retryLimit)
          this.logger.info({ ...fields, durationMs: Date.now() - started }, 'Job completed')
        } catch (error) {
          this.logger.error({ ...fields, ...failureDiagnostics(error) }, 'Job attempt failed')
          // pg-boss stores thrown errors. Never attach provider or database exception data to jobs.
          // eslint-disable-next-line preserve-caught-error
          throw new Error('Job attempt failed')
        }
      },
    )
  }

  async jobState(name: JobName, id: string): Promise<string | null> {
    return (await this.boss.getJobById(name, id))?.state ?? null
  }

  async healthSnapshot(): Promise<
    {
      queue: string
      ready: number
      deferred: number
      active: number
      failed: number
      oldestReadySeconds: number | null
    }[]
  > {
    const metrics = []
    for (const queue of [...JOBS, 'dayfold-failed']) {
      const [stats] = await this.boss.getQueueStats(queue, { limit: 1, force: true })
      if (!stats) continue
      metrics.push({
        queue,
        ready: stats.readyCount,
        deferred: stats.deferredCount,
        active: stats.activeCount,
        failed: stats.failedCount,
        oldestReadySeconds: stats.readyOldestSeconds,
      })
    }
    return metrics
  }

  async scheduleSweep(): Promise<void> {
    await this.boss.schedule('reminder-sweep', '* * * * *', {}, { tz: 'UTC' })
    await this.boss.schedule('assistance-sweep', '*/5 * * * *', {}, { tz: 'UTC' })
  }

  async beforeApplicationShutdown(): Promise<void> {
    await this.boss.stop({ graceful: true, timeout: 30_000 })
  }
}
