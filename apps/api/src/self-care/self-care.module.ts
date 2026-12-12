import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { DatabaseModule } from '../database/database.module.js'
import { CareProductsController } from './care-products.controller.js'
import { CareProductsRepository } from './care-products.repository.js'
import { CareProductsService } from './care-products.service.js'
import { CheckInsController } from './check-ins.controller.js'
import { CheckInsRepository } from './check-ins.repository.js'
import { CheckInsService } from './check-ins.service.js'

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [CheckInsController, CareProductsController],
  providers: [CheckInsRepository, CheckInsService, CareProductsRepository, CareProductsService],
  exports: [CheckInsService, CareProductsService],
})
export class SelfCareModule {}
