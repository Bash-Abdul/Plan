import { Module } from '@nestjs/common'
import { ENV } from '../config/environment.js'
import { DatabaseModule } from '../database/database.module.js'
import { Database } from '../database/database.service.js'
import { EmailModule } from '../email/email.module.js'
import { EmailService } from '../email/email.service.js'
import { LoggingModule } from '../http/logging.module.js'
import { API_LOGGER } from '../http/request-logging.js'
import { AccountRateLimit } from './account-rate-limit.js'
import { AUTH, createAuth } from './auth.factory.js'
import { SessionGuard } from './session.guard.js'

@Module({
  imports: [DatabaseModule, LoggingModule, EmailModule],
  providers: [
    { provide: AUTH, useFactory: createAuth, inject: [Database, ENV, API_LOGGER, EmailService] },
    SessionGuard,
    AccountRateLimit,
  ],
  exports: [AUTH, SessionGuard, AccountRateLimit],
})
export class AuthModule {}
