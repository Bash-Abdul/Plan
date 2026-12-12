import 'dotenv/config'
import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import type { Logger } from 'pino'
import { EnvironmentError } from '../config/environment.js'
import { failureDiagnostics } from '../http/failure-diagnostics.js'
import { API_LOGGER } from '../http/request-logging.js'
import { AssistanceService } from '../assistance/assistance.service.js'
import { JobQueue } from '../jobs/job-queue.js'
import { RemindersService } from '../reminders/reminders.service.js'
import { WorkerMonitor } from './worker-monitor.js'
import { WorkerModule } from './worker.module.js'

async function start(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerModule, {
    logger: false,
    abortOnError: false,
  })
  const logger = app.get<Logger>(API_LOGGER)
  try {
    app.enableShutdownHooks()
    const jobs = app.get(JobQueue)
    const reminders = app.get(RemindersService)
    await jobs.work('reminder-sweep', () => reminders.sweep())
    await jobs.work('reminder-delivery', ({ id }) => reminders.deliver(id))
    await jobs.work('email-delivery', ({ id }, lastAttempt) =>
      reminders.deliverEmail(id, lastAttempt),
    )
    const assistance = app.get(AssistanceService)
    await jobs.work('assistance-sweep', () => assistance.sweep())
    await jobs.work('assistance-evaluate', ({ userId }) => assistance.deliver(userId))
    await jobs.work('assistance-email', ({ id }, lastAttempt) =>
      assistance.deliverEmail(id, lastAttempt),
    )
    await jobs.work('assistance-push', ({ id }, lastAttempt) =>
      assistance.deliverPush(id, lastAttempt),
    )
    await jobs.scheduleSweep()
    await jobs.send('assistance-sweep', {})
    await jobs.send('reminder-sweep', {})
    await app.get(WorkerMonitor).start()
    logger.info('Worker ready')
  } catch (error) {
    logger.error(failureDiagnostics(error), 'Worker startup failed')
    await app.close()
    process.exitCode = 1
  }
}

void start().catch((error: unknown) => {
  const message =
    error instanceof EnvironmentError
      ? `Invalid worker configuration: ${error.message}`
      : 'Worker startup failed'
  process.stderr.write(JSON.stringify({ level: 'error', message }) + '\n')
  process.exitCode = 1
})
