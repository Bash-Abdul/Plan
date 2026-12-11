import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { requiredText } from '../planner/dates.js'
import type { CareProduct, WriteCareProduct } from './care-products.dto.js'
import { CareProductsRepository } from './care-products.repository.js'

const PRODUCT_LIMIT = 100

@Injectable()
export class CareProductsService {
  constructor(private readonly repository: CareProductsRepository) {}

  list(userId: string): Promise<CareProduct[]> {
    return this.repository.list(userId, PRODUCT_LIMIT)
  }

  async save(userId: string, input: WriteCareProduct, id?: string): Promise<void> {
    const item = { name: requiredText(input.name), stock: input.stock }
    if (id) {
      if (!(await this.repository.replace(userId, id, item)))
        throw new NotFoundException('Care product not found')
      return
    }
    await this.repository.atomically(async () => {
      await this.repository.lockInventory(userId)
      if ((await this.repository.count(userId)) >= PRODUCT_LIMIT)
        throw new ConflictException('Product inventory limit reached')
      await this.repository.create(userId, item)
    })
  }

  async remove(userId: string, id: string): Promise<void> {
    if (!(await this.repository.remove(userId, id)))
      throw new NotFoundException('Care product not found')
  }
}
