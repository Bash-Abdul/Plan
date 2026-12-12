import { AssistanceWakeupModule } from './assistance-wakeup.module.js'
import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { EmailModule } from '../email/email.module.js'
import { AssistanceDispatchRepository } from './assistance-dispatch.repository.js'
import { FitnessModule } from '../fitness/fitness.module.js'
import { PushModule } from '../push/push.module.js'
import { JobsModule } from '../jobs/jobs.module.js'
import { MoneyModule } from '../money/money.module.js'
import { NotificationsModule } from '../notifications/notifications.module.js'
import { ScheduleModule } from '../schedule/schedule.module.js'
import { SelfCareModule } from '../self-care/self-care.module.js'
import { TasksModule } from '../tasks/tasks.module.js'
import { UsersModule } from '../users/users.module.js'
import { AssistanceScanRepository } from './assistance-scan.repository.js'
import { AssistanceService } from './assistance.service.js'
import { DatabaseModule } from '../database/database.module.js'
import { AssistancePreferencesRepository } from './assistance-preferences.repository.js'
import { AssistancePreferencesService } from './assistance-preferences.service.js'
import { AssistanceController } from './assistance.controller.js'

@Module({
  imports: [
    AuthModule,
    AssistanceWakeupModule,
    DatabaseModule,
    EmailModule,
    FitnessModule,
    JobsModule,
    MoneyModule,
    NotificationsModule,
    PushModule,
    ScheduleModule,
    SelfCareModule,
    TasksModule,
    UsersModule,
  ],
  controllers: [AssistanceController],
  providers: [
    AssistancePreferencesRepository,
    AssistancePreferencesService,
    AssistanceScanRepository,
    AssistanceDispatchRepository,
    AssistanceService,
  ],
  exports: [AssistancePreferencesService, AssistanceService],
})
export class AssistanceModule {}
