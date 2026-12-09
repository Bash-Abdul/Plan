import 'dotenv/config'
import type { Logger } from 'pino'
import { createApp } from './app.js'
import { ENV, EnvironmentError } from './config/environment.js'
import type { Environment } from './config/environment.js'
import { failureDiagnostics } from './http/failure-diagnostics.js'
import { API_LOGGER } from './http/request-logging.js'

async function start(): Promise<void> {
  const app = await createApp()
  const logger = app.get<Logger>(API_LOGGER)
  try {
    app.enableShutdownHooks()
    const { port } = app.get<Environment>(ENV)
    await app.listen(port)
    logger.info({ port }, 'API listening')
  } catch (error) {
    logger.error(failureDiagnostics(error), 'API startup failed')
    await app.close()
    process.exitCode = 1
  }
}

void start().catch((error: unknown) => {
  const message =
    error instanceof EnvironmentError
      ? `Invalid API configuration: ${error.message}`
      : 'API startup failed'
  process.stderr.write(JSON.stringify({ level: 'error', message }) + '\n')
  process.exitCode = 1
})
