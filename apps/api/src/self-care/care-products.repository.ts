import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import type { CareProduct, WriteCareProduct } from './care-products.dto.js'

const fields = { id: true, name: true, stock: true } as const

@Injectable()
export class CareProductsRepository {
  constructor(private readonly database: Database) {}

  atomically<T>(operation: () => Promise<T>): Promise<T> {
    return this.database.transaction(operation)
  }

  async lockInventory(userId: string): Promise<void> {
    await this.database.persistence
      .$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`
  }

  list(userId: string, limit: number): Promise<CareProduct[]> {
    return this.database.persistence.careProduct.findMany({
      where: { userId },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: fields,
      take: limit,
    })
  }

  count(userId: string): Promise<number> {
    return this.database.persistence.careProduct.count({ where: { userId } })
  }

  async create(userId: string, input: WriteCareProduct): Promise<void> {
    await this.database.persistence.careProduct.create({ data: { userId, ...input } })
  }

  async replace(userId: string, id: string, input: WriteCareProduct): Promise<boolean> {
    const result = await this.database.persistence.careProduct.updateMany({
      where: { userId, id },
      data: input,
    })
    return result.count > 0
  }

  async remove(userId: string, id: string): Promise<boolean> {
    const result = await this.database.persistence.careProduct.deleteMany({ where: { userId, id } })
    return result.count > 0
  }
}
