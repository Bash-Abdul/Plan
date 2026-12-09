import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { CalendarModule } from '../calendar/calendar.module.js'
import { RoutinesModule } from '../routines/routines.module.js'
import { TasksModule } from '../tasks/tasks.module.js'
import { UsersModule } from '../users/users.module.js'
import { TodayController } from './today.controller.js'
import { TodayService } from './today.service.js'

@Module({
  imports: [AuthModule, TasksModule, CalendarModule, RoutinesModule, UsersModule],
  controllers: [TodayController],
  providers: [TodayService],
})
export class TodayModule {}
