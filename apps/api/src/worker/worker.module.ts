import { Module } from '@nestjs/common'
import { EnvironmentModule } from '../config/environment.module.js'
import { LoggingModule } from '../http/logging.module.js'
import { RemindersModule } from '../reminders/reminders.module.js'
import { JobsModule } from '../jobs/jobs.module.js'

@Module({ imports: [EnvironmentModule, LoggingModule, JobsModule, RemindersModule] })
export class WorkerModule {}
