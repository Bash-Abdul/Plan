import { AsyncLocalStorage } from 'node:async_hooks'
import { Inject, Injectable } from '@nestjs/common'
import type { OnApplicationShutdown } from '@nestjs/common'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client.js'
import type { Prisma } from '../generated/prisma/client.js'
import { ENV } from '../config/environment.js'
import type { Environment } from '../config/environment.js'

@Injectable()
export class Database implements OnApplicationShutdown {
  readonly client: PrismaClient
  private readonly transactions = new AsyncLocalStorage<Prisma.TransactionClient>()

  get persistence(): Prisma.TransactionClient {
    return this.transactions.getStore() ?? this.client
  }

  transaction<T>(operation: () => Promise<T>): Promise<T> {
    if (this.transactions.getStore()) return operation()
    return this.client.$transaction((client) => this.transactions.run(client, operation))
  }

  constructor(@Inject(ENV) env: Environment) {
    const adapter = new PrismaPg({
      connectionString: env.databaseUrl,
      connectionTimeoutMillis: 3000,
      max: env.databasePoolMax,
    })
    this.client = new PrismaClient({ adapter })
  }

  onApplicationShutdown(): Promise<void> {
    return this.client.$disconnect()
  }
}
