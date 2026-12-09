import { Module } from '@nestjs/common'
import { ENV } from '../config/environment.js'
import { API_LOGGER, createLogger } from './request-logging.js'

@Module({
  providers: [{ provide: API_LOGGER, useFactory: createLogger, inject: [ENV] }],
  exports: [API_LOGGER],
})
export class LoggingModule {}
