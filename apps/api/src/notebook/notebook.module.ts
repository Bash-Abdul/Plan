import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { DatabaseModule } from '../database/database.module.js'
import { NotebookController } from './notebook.controller.js'
import { NotebookRepository } from './notebook.repository.js'
import { NotebookService } from './notebook.service.js'

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [NotebookController],
  providers: [NotebookRepository, NotebookService],
  exports: [NotebookService],
})
export class NotebookModule {}
