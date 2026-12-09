import { Module } from '@nestjs/common'
import { DatabaseModule } from '../database/database.module.js'
import { SeriesRepository } from './series.repository.js'
import { SeriesService } from './series.service.js'

@Module({
  imports: [DatabaseModule],
  providers: [SeriesRepository, SeriesService],
  exports: [SeriesService],
})
export class RecurrenceModule {}
