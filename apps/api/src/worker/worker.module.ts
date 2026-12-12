import { DatabaseModule } from '../database/database.module.js'
import { WorkerMonitor } from './worker-monitor.js'
import { AssistanceModule } from '../assistance/assistance.module.js'
import { Module } from '@nestjs/common'
import { EnvironmentModule } from '../config/environment.module.js'
import { LoggingModule } from '../http/logging.module.js'
import { RemindersModule } from '../reminders/reminders.module.js'
import { JobsModule } from '../jobs/jobs.module.js'

@Module({
  imports: [
    EnvironmentModule,
    DatabaseModule,
    LoggingModule,
    JobsModule,
    RemindersModule,
    AssistanceModule,
  ],
  providers: [WorkerMonitor],
})
export class WorkerModule {}
