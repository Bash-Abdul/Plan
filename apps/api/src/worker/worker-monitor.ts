import { createServer } from 'node:http'
import type { Server } from 'node:http'
import { performance } from 'node:perf_hooks'
import { Inject, Injectable } from '@nestjs/common'
import type { Logger } from 'pino'
import { ENV } from '../config/environment.js'
import type { Environment } from '../config/environment.js'
import { Database } from '../database/database.service.js'
import { failureDiagnostics } from '../http/failure-diagnostics.js'
import { API_LOGGER } from '../http/request-logging.js'
import { JobQueue } from '../jobs/job-queue.js'

@Injectable()
export class WorkerMonitor {
  private server?: Server
  private timer?: NodeJS.Timeout
  private sampling = false
  private lastCpu = process.cpuUsage()

  constructor(
    @Inject(ENV) private readonly env: Environment,
    @Inject(API_LOGGER) private readonly logger: Logger,
    private readonly db: Database,
    private readonly jobs: JobQueue,
  ) {}

  async start(): Promise<void> {
    if (this.env.workerHealthPort !== null) {
      const server = createServer((request, response) => {
        response.setHeader('Content-Type', 'application/json')
        response.setHeader('Cache-Control', 'no-store')
        if (
          request.method !== 'GET' ||
          !['/health/live', '/health/ready'].includes(request.url ?? '')
        ) {
          response.writeHead(404).end('{"status":"unavailable"}')
          return
        }
        if (request.url === '/health/live') {
          response.end('{"status":"ok"}')
          return
        }
        void this.db.client.$queryRaw`SELECT 1`.then(
          () => response.end('{"status":"ok"}'),
          () => response.writeHead(503).end('{"status":"unavailable"}'),
        )
      })
      this.server = server
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject)
        server.listen(this.env.workerHealthPort ?? 0, '127.0.0.1', () => {
          server.off('error', reject)
          resolve()
        })
      })
      server.on('error', (error) =>
        this.logger.error(failureDiagnostics(error), 'Worker health listener failed'),
      )
    }
    this.timer = setInterval(() => void this.sample(), 60_000)
    this.timer.unref()
    void this.sample()
  }

  private async sample(): Promise<void> {
    if (this.sampling) return
    this.sampling = true
    const cpu = process.cpuUsage(this.lastCpu)
    this.lastCpu = process.cpuUsage()
    const start = performance.now()
    try {
      await this.db.client.$queryRaw`SELECT 1`
      const postgresProbeMs = Math.round(performance.now() - start)
      const queues = await this.jobs.healthSnapshot()
      this.logger.info(
        {
          queues,
          postgresProbeMs,
          rssBytes: process.memoryUsage.rss(),
          cpuMs: Math.round((cpu.user + cpu.system) / 1_000),
        },
        'Worker health sample',
      )
    } catch (error) {
      this.logger.warn(failureDiagnostics(error), 'Worker health sample unavailable')
    } finally {
      this.sampling = false
    }
  }

  async beforeApplicationShutdown(): Promise<void> {
    clearInterval(this.timer)
    const server = this.server
    if (!server?.listening) return
    await new Promise<void>((resolve) => {
      server.close(() => resolve())
      server.closeAllConnections()
    })
  }
}
