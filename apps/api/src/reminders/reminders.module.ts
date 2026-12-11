import { FitnessModule } from '../fitness/fitness.module.js'
import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { CalendarModule } from '../calendar/calendar.module.js'
import { DatabaseModule } from '../database/database.module.js'
import { EmailModule } from '../email/email.module.js'
import { JobsModule } from '../jobs/jobs.module.js'
import { NotificationsModule } from '../notifications/notifications.module.js'
import { RecurrenceModule } from '../recurrence/recurrence.module.js'
import { RoutinesModule } from '../routines/routines.module.js'
import { TasksModule } from '../tasks/tasks.module.js'
import { UsersModule } from '../users/users.module.js'
import { ReminderSourceService } from './reminder-source.service.js'
import { RemindersController } from './reminders.controller.js'
import { RemindersRepository } from './reminders.repository.js'
import { RemindersService } from './reminders.service.js'

@Module({
  imports: [
    AuthModule,
    CalendarModule,
    DatabaseModule,
    EmailModule,
    JobsModule,
    NotificationsModule,
    RecurrenceModule,
    RoutinesModule,
    TasksModule,
    FitnessModule,
    UsersModule,
  ],
  controllers: [RemindersController],
  providers: [RemindersRepository, ReminderSourceService, RemindersService],
  exports: [RemindersService],
})
export class RemindersModule {}
