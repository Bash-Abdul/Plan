import { AssistanceWakeupModule } from '../assistance/assistance-wakeup.module.js'
import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { DatabaseModule } from '../database/database.module.js'
import { RecurrenceModule } from '../recurrence/recurrence.module.js'
import { UsersModule } from '../users/users.module.js'
import { TasksController } from './tasks.controller.js'
import { TasksRepository } from './tasks.repository.js'
import { TasksService } from './tasks.service.js'

@Module({
  imports: [AuthModule, AssistanceWakeupModule, DatabaseModule, UsersModule, RecurrenceModule],
  controllers: [TasksController],
  providers: [TasksRepository, TasksService],
  exports: [TasksService],
})
export class TasksModule {}
