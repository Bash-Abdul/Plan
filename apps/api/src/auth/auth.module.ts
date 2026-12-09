import { Module } from '@nestjs/common'
import { ENV } from '../config/environment.js'
import { DatabaseModule } from '../database/database.module.js'
import { Database } from '../database/database.service.js'
import { LoggingModule } from '../http/logging.module.js'
import { API_LOGGER } from '../http/request-logging.js'
import { AUTH, createAuth } from './auth.factory.js'
import { SessionGuard } from './session.guard.js'

@Module({
  imports: [DatabaseModule, LoggingModule],
  providers: [
    { provide: AUTH, useFactory: createAuth, inject: [Database, ENV, API_LOGGER] },
    SessionGuard,
  ],
  exports: [AUTH, SessionGuard],
})
export class AuthModule {}
