import { AssistanceWakeupModule } from '../assistance/assistance-wakeup.module.js'
import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { DatabaseModule } from '../database/database.module.js'
import { TasksModule } from '../tasks/tasks.module.js'
import { RecurrenceModule } from '../recurrence/recurrence.module.js'
import { UsersModule } from '../users/users.module.js'
import { CalendarController } from './calendar.controller.js'
import { CalendarRepository } from './calendar.repository.js'
import { CalendarService } from './calendar.service.js'

@Module({
  imports: [
    AuthModule,
    AssistanceWakeupModule,
    DatabaseModule,
    TasksModule,
    UsersModule,
    RecurrenceModule,
  ],
  controllers: [CalendarController],
  providers: [CalendarRepository, CalendarService],
  exports: [CalendarService],
})
export class CalendarModule {}
