import { Module } from '@nestjs/common'
import { DatabaseModule } from '../database/database.module.js'
import { JobsModule } from '../jobs/jobs.module.js'
import { AssistanceWakeupRepository } from './assistance-wakeup.repository.js'
import { AssistanceWakeupService } from './assistance-wakeup.service.js'

@Module({
  imports: [DatabaseModule, JobsModule],
  providers: [AssistanceWakeupRepository, AssistanceWakeupService],
  exports: [AssistanceWakeupService],
})
export class AssistanceWakeupModule {}
