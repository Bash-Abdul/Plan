import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { CalendarModule } from '../calendar/calendar.module.js'
import { FitnessModule } from '../fitness/fitness.module.js'
import { GroceryModule } from '../groceries/grocery.module.js'
import { MoneyModule } from '../money/money.module.js'
import { NotebookModule } from '../notebook/notebook.module.js'
import { RoutinesModule } from '../routines/routines.module.js'
import { TasksModule } from '../tasks/tasks.module.js'
import { UsersModule } from '../users/users.module.js'
import { ScheduleController } from './schedule.controller.js'
import { ScheduleService } from './schedule.service.js'

@Module({
  imports: [
    AuthModule,
    CalendarModule,
    FitnessModule,
    GroceryModule,
    MoneyModule,
    NotebookModule,
    RoutinesModule,
    TasksModule,
    UsersModule,
  ],
  controllers: [ScheduleController],
  providers: [ScheduleService],
  exports: [ScheduleService],
})
export class ScheduleModule {}
