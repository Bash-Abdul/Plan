import { Module } from '@nestjs/common'
import { DatabaseModule } from '../database/database.module.js'
import { LoggingModule } from '../http/logging.module.js'
import { JobQueue } from './job-queue.js'

@Module({
  imports: [DatabaseModule, LoggingModule],
  providers: [JobQueue],
  exports: [JobQueue],
})
export class JobsModule {}
