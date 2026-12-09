import { Module } from '@nestjs/common'
import { CalendarModule } from './calendar/calendar.module.js'
import { AuthModule } from './auth/auth.module.js'
import { EnvironmentModule } from './config/environment.module.js'
import { HealthModule } from './health/health.module.js'
import { LoggingModule } from './http/logging.module.js'
import { UsersModule } from './users/users.module.js'
import { RoutinesModule } from './routines/routines.module.js'
import { TodayModule } from './today/today.module.js'
import { TasksModule } from './tasks/tasks.module.js'

@Module({
  imports: [
    EnvironmentModule,
    LoggingModule,
    AuthModule,
    UsersModule,
    HealthModule,
    TasksModule,
    CalendarModule,
    RoutinesModule,
    TodayModule,
  ],
})
export class AppModule {}
