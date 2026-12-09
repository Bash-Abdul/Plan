import { Controller, Get, ServiceUnavailableException } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { Database } from '../database/database.service.js'

type HealthStatus = { status: 'ok' }

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly db: Database) {}

  @Get('live')
  live(): HealthStatus {
    return { status: 'ok' }
  }

  @Get('ready')
  async ready(): Promise<HealthStatus> {
    try {
      await this.db.client.$queryRaw`SELECT 1`
    } catch {
      throw new ServiceUnavailableException('Database unavailable')
    }
    return { status: 'ok' }
  }
}
