import { Inject, Injectable } from '@nestjs/common'
import type { OnModuleDestroy } from '@nestjs/common'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client.js'
import { ENV } from '../config/environment.js'
import type { Environment } from '../config/environment.js'

@Injectable()
export class Database implements OnModuleDestroy {
  readonly client: PrismaClient

  constructor(@Inject(ENV) env: Environment) {
    const adapter = new PrismaPg({
      connectionString: env.databaseUrl,
      connectionTimeoutMillis: 3000,
    })
    this.client = new PrismaClient({ adapter })
  }

  onModuleDestroy(): Promise<void> {
    return this.client.$disconnect()
  }
}
