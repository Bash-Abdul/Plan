import { FitnessModule } from './fitness/fitness.module.js'
import { Module } from '@nestjs/common'
import { CalendarModule } from './calendar/calendar.module.js'
import { AssistanceModule } from './assistance/assistance.module.js'
import { AuthModule } from './auth/auth.module.js'
import { EnvironmentModule } from './config/environment.module.js'
import { GroceryModule } from './groceries/grocery.module.js'
import { HealthModule } from './health/health.module.js'
import { MoneyModule } from './money/money.module.js'
import { NotebookModule } from './notebook/notebook.module.js'
import { JobsModule } from './jobs/jobs.module.js'
import { LoggingModule } from './http/logging.module.js'
import { UsersModule } from './users/users.module.js'
import { RemindersModule } from './reminders/reminders.module.js'
import { RoutinesModule } from './routines/routines.module.js'
import { ScheduleModule } from './schedule/schedule.module.js'
import { TodayModule } from './today/today.module.js'
import { SelfCareModule } from './self-care/self-care.module.js'
import { TasksModule } from './tasks/tasks.module.js'

@Module({
  imports: [
    EnvironmentModule,
    LoggingModule,
    JobsModule,
    AuthModule,
    UsersModule,
    HealthModule,
    GroceryModule,
    SelfCareModule,
    TasksModule,
    FitnessModule,
    NotebookModule,
    MoneyModule,
    CalendarModule,
    RoutinesModule,
    RemindersModule,
    TodayModule,
    ScheduleModule,
    AssistanceModule,
  ],
})
export class AppModule {}
