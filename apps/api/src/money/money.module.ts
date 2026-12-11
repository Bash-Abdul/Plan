import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { DatabaseModule } from '../database/database.module.js'
import { RecurrenceModule } from '../recurrence/recurrence.module.js'
import { MoneyController } from './money.controller.js'
import { MoneyRepository } from './money.repository.js'
import { MoneyService } from './money.service.js'

@Module({
  imports: [AuthModule, DatabaseModule, RecurrenceModule],
  controllers: [MoneyController],
  providers: [MoneyRepository, MoneyService],
  exports: [MoneyService],
})
export class MoneyModule {}
