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
import { JOBS, validJobPayload } from './job-payloads.js'
import type { JobName, JobPayloads } from './job-payloads.js'

const FAILED_QUEUE = 'dayfold-failed'

@Injectable()
export class JobQueue implements OnModuleInit, BeforeApplicationShutdown {
  private readonly boss: PgBoss

  constructor(
    @Inject(ENV) private readonly env: Environment,
    @Inject(API_LOGGER) private readonly logger: Logger,
    private readonly database: Database,
  ) {
    this.boss = new PgBoss({ connectionString: env.databaseUrl, max: 4 })
    this.boss.on('error', (error) => logger.error(failureDiagnostics(error), 'Job queue error'))
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.boss.start()
      await this.boss.createQueue(FAILED_QUEUE, { retryLimit: 0, retentionSeconds: 604_800 })
      for (const name of JOBS) {
        await this.boss.createQueue(name, {
          expireInSeconds: 60,
          retryLimit: 4,
          retryDelay: 10,
          retryBackoff: true,
          retryDelayMax: 300,
          deadLetter: FAILED_QUEUE,
          retentionSeconds: 604_800,
        })
      }
    } catch (error) {
      await this.boss.stop({ graceful: false })
      throw error
    }
  }

  send<N extends JobName>(
    name: N,
    data: JobPayloads[N],
    options: Pick<SendOptions, 'id' | 'startAfter' | 'retryLimit' | 'retryDelay'> = {},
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
        const fields = { jobId: job.id, queue: name }
        if (!validJobPayload(name, job.data)) {
          this.logger.warn(fields, 'Invalid job payload')
          throw new Error('Invalid job payload')
        }
        try {
          await handler(job.data, job.retryCount >= job.retryLimit)
          this.logger.info(fields, 'Job completed')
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

  async scheduleSweep(): Promise<void> {
    await this.boss.schedule('reminder-sweep', '* * * * *', {}, { tz: 'UTC' })
    await this.boss.schedule('assistance-sweep', '*/5 * * * *', {}, { tz: 'UTC' })
  }

  async beforeApplicationShutdown(): Promise<void> {
    await this.boss.stop({ graceful: true, timeout: 30_000 })
  }
}
