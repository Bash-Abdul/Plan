import { AssistanceWakeupModule } from '../assistance/assistance-wakeup.module.js'
import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { DatabaseModule } from '../database/database.module.js'
import { FitnessController } from './fitness.controller.js'
import { FitnessRepository } from './fitness.repository.js'
import { FitnessService } from './fitness.service.js'

@Module({
  imports: [AuthModule, AssistanceWakeupModule, DatabaseModule],
  controllers: [FitnessController],
  providers: [FitnessRepository, FitnessService],
  exports: [FitnessService],
})
export class FitnessModule {}
