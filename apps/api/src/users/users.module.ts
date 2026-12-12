import { AccountDataController } from './account-data.controller.js'
import { AccountDataService } from './account-data.service.js'
import { AccountDataRepository } from './account-data.repository.js'
import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { DatabaseModule } from '../database/database.module.js'
import { UsersController } from './users.controller.js'
import { UsersRepository } from './users.repository.js'
import { UsersService } from './users.service.js'

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [UsersController, AccountDataController],
  providers: [UsersRepository, UsersService, AccountDataService, AccountDataRepository],
  exports: [UsersService],
})
export class UsersModule {}
