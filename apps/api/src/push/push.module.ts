import { LoggingModule } from '../http/logging.module.js'
import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { DatabaseModule } from '../database/database.module.js'
import { PushController } from './push.controller.js'
import { PushRepository } from './push.repository.js'
import { PushService } from './push.service.js'
import { PushTransport } from './push-transport.js'

@Module({
  imports: [AuthModule, DatabaseModule, LoggingModule],
  controllers: [PushController],
  providers: [PushRepository, PushService, PushTransport],
  exports: [PushService],
})
export class PushModule {}
