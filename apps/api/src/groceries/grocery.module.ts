import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { DatabaseModule } from '../database/database.module.js'
import { GroceryController } from './grocery.controller.js'
import { GroceryRepository } from './grocery.repository.js'
import { GroceryService } from './grocery.service.js'

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [GroceryController],
  providers: [GroceryRepository, GroceryService],
  exports: [GroceryService],
})
export class GroceryModule {}
