import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { DatabaseModule } from '../database/database.module.js'
import { RecurrenceModule } from '../recurrence/recurrence.module.js'
import { UsersModule } from '../users/users.module.js'
import { RoutinesController } from './routines.controller.js'
import { RoutinesRepository } from './routines.repository.js'
import { RoutinesService } from './routines.service.js'

@Module({
  imports: [AuthModule, DatabaseModule, RecurrenceModule, UsersModule],
  controllers: [RoutinesController],
  providers: [RoutinesRepository, RoutinesService],
  exports: [RoutinesService],
})
export class RoutinesModule {}
