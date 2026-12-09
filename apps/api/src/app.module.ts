import { Module } from '@nestjs/common'
import { AuthModule } from './auth/auth.module.js'
import { EnvironmentModule } from './config/environment.module.js'
import { HealthModule } from './health/health.module.js'
import { LoggingModule } from './http/logging.module.js'
import { UsersModule } from './users/users.module.js'

@Module({ imports: [EnvironmentModule, LoggingModule, AuthModule, UsersModule, HealthModule] })
export class AppModule {}
