import 'dotenv/config'
import { PgBoss } from 'pg-boss'
import { EnvironmentError, loadEnvironment } from '../config/environment.js'
import { provisionQueues } from './queue-provisioning.js'

async function setup(): Promise<void> {
  const env = loadEnvironment(process.env)
  const boss = new PgBoss({
    connectionString: env.databaseUrl,
    max: 2,
    schedule: false,
    supervise: false,
  })
  try {
    await boss.start()
    await provisionQueues(boss, env.queueRetentionSeconds, { updateExisting: true })
    process.stdout.write('Dayfold queues are ready.\n')
  } finally {
    await boss.stop({ graceful: false })
  }
}

void setup().catch((error: unknown) => {
  const message = error instanceof EnvironmentError ? error.message : 'Database queue setup failed'
  process.stderr.write(message + '\n')
  process.exitCode = 1
})
