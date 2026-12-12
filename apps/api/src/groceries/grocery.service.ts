import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { requireDate, requiredText, requireRange, shiftDate } from '../planner/dates.js'
import type { WriteMeal, WriteShoppingItem } from './grocery.dto.js'
import { GroceryRepository } from './grocery.repository.js'
import type {
  Meal,
  MealInput,
  ShoppingItem,
  ShoppingItemInput,
  ShoppingList,
  ShoppingListSummary,
} from './grocery.types.js'

function itemInput(input: WriteShoppingItem): ShoppingItemInput {
  const quantity = input.quantity ?? null
  const unit = input.unit?.trim() || null
  if (quantity && !/[1-9]/.test(quantity))
    throw new BadRequestException('Quantity must be positive')
  if (unit && !quantity) throw new BadRequestException('Enter a quantity for this unit')
  return {
    title: requiredText(input.title),
    quantity,
    unit,
    category: input.category?.trim() || null,
  }
}

@Injectable()
export class GroceryService {
  constructor(private readonly repository: GroceryRepository) {}

  lists(userId: string): Promise<ShoppingListSummary[]> {
    return this.repository.lists(userId)
  }

  async list(userId: string, id: string): Promise<ShoppingList & { items: ShoppingItem[] }> {
    const list = await this.repository.getList(userId, id)
    if (!list) throw new NotFoundException('Shopping list not found')
    return { ...list, items: await this.repository.items(id) }
  }

  createList(
    userId: string,
    title: string,
    copyId?: string,
    date?: string | null,
  ): Promise<ShoppingList> {
    const normalized = requiredText(title)
    return this.repository.atomically(async () => {
      await this.repository.lockLists(userId)
      if ((await this.repository.lists(userId)).length >= 50)
        throw new ConflictException('Shopping list limit reached')
      const items = copyId ? await this.lockedItems(userId, copyId) : []
      const list = await this.repository.addList(
        userId,
        normalized,
        date ? requireDate(date) : date,
      )
      if (items.length) await this.repository.copyItems(list.id, items)
      return list
    })
  }

  async renameList(
    userId: string,
    id: string,
    title: string,
    date?: string | null,
  ): Promise<ShoppingList> {
    return this.repository.atomically(async () => {
      await this.requireListLock(userId, id)
      return this.repository.renameList(
        userId,
        id,
        requiredText(title),
        date ? requireDate(date) : date,
      )
    })
  }

  removeList(userId: string, id: string): Promise<void> {
    return this.repository.atomically(async () => {
      await this.requireListLock(userId, id)
      await this.repository.removeList(userId, id)
    })
  }

  private async requireListLock(userId: string, id: string): Promise<void> {
    if (!(await this.repository.lockList(userId, id)))
      throw new NotFoundException('Shopping list not found')
  }

  private async lockedItems(userId: string, id: string): Promise<ShoppingItem[]> {
    await this.requireListLock(userId, id)
    return this.repository.items(id)
  }

  private async requireItem(userId: string, listId: string, itemId: string): Promise<void> {
    if (!(await this.lockedItems(userId, listId)).some((item) => item.id === itemId))
      throw new NotFoundException('Shopping list item not found')
  }

  createItem(userId: string, listId: string, input: WriteShoppingItem): Promise<ShoppingItem> {
    const normalized = itemInput(input)
    return this.repository.atomically(async () => {
      const items = await this.lockedItems(userId, listId)
      if (items.length >= 100) throw new ConflictException('Shopping list item limit reached')
      return this.repository.addItem(listId, normalized, (items.at(-1)?.position ?? -1) + 1)
    })
  }

  editItem(
    userId: string,
    listId: string,
    id: string,
    input: WriteShoppingItem,
  ): Promise<ShoppingItem> {
    return this.repository.atomically(async () => {
      await this.requireItem(userId, listId, id)
      return this.repository.editItem(listId, id, itemInput(input))
    })
  }

  purchase(userId: string, listId: string, id: string, purchased: boolean): Promise<ShoppingItem> {
    return this.repository.atomically(async () => {
      await this.requireItem(userId, listId, id)
      return this.repository.editItem(listId, id, { purchased })
    })
  }

  removeItem(userId: string, listId: string, id: string): Promise<void> {
    return this.repository.atomically(async () => {
      await this.requireItem(userId, listId, id)
      await this.repository.removeItem(listId, id)
    })
  }

  reorder(userId: string, listId: string, ids: string[]): Promise<void> {
    return this.repository.atomically(async () => {
      const actual = new Set((await this.lockedItems(userId, listId)).map((item) => item.id))
      if (ids.length !== actual.size || ids.some((id) => !actual.delete(id)))
        throw new ConflictException('The items in this list have changed')
      for (const [position, id] of ids.entries())
        await this.repository.editItem(listId, id, { position })
    })
  }

  mealsForDay(userId: string, date: string): Promise<Meal[]> {
    return this.repository.meals(userId, requireDate(date), shiftDate(date, 1))
  }

  async meals(
    userId: string,
    from: string,
  ): Promise<{ planned: Meal[]; saved: Meal[]; truncated: boolean }> {
    requireDate(from)
    const [planned, saved] = await Promise.all([
      this.repository.meals(userId, from, shiftDate(from, 7)),
      this.repository.savedMeals(userId),
    ])
    return { planned: planned.slice(0, 140), saved, truncated: planned.length > 140 }
  }

  async schedule(
    userId: string,
    from: string,
    to: string,
  ): Promise<{ lists: ShoppingListSummary[]; meals: Meal[]; truncated: boolean }> {
    requireRange(from, to)
    const [lists, meals] = await Promise.all([
      this.repository.lists(userId, { from, to }),
      this.repository.meals(userId, from, to),
    ])
    return { lists, meals: meals.slice(0, 140), truncated: meals.length > 140 }
  }

  private meal(input: WriteMeal): MealInput {
    return {
      title: requiredText(input.title),
      slot: requiredText(input.slot),
      date: input.date ? requireDate(input.date) : null,
    }
  }

  saveMeal(userId: string, input: WriteMeal, id?: string): Promise<Meal> {
    return this.repository.atomically(async () => {
      await this.repository.lockLists(userId)
      const normalized = this.meal(input)
      const previous = id ? await this.repository.getMeal(userId, id) : null
      if (id && !previous) throw new NotFoundException('Meal not found')
      const matching = normalized.date
        ? await this.repository.meals(userId, normalized.date, shiftDate(normalized.date, 1))
        : await this.repository.savedMeals(userId)
      if (previous?.date !== normalized.date && matching.length >= (normalized.date ? 20 : 100))
        throw new ConflictException('Meal limit reached')
      if (
        matching.some(
          (entry) =>
            entry.id !== id && entry.title === normalized.title && entry.slot === normalized.slot,
        )
      )
        throw new ConflictException('This meal already exists')
      return id
        ? this.repository.editMeal(userId, id, normalized)
        : this.repository.addMeal(userId, normalized)
    })
  }

  async deleteMeal(userId: string, id: string): Promise<void> {
    if (!(await this.repository.removeMeal(userId, id)))
      throw new NotFoundException('Meal not found')
  }

  copyPreviousWeek(userId: string, from: string): Promise<{ copied: number }> {
    requireDate(from)
    return this.repository.atomically(async () => {
      await this.repository.lockLists(userId)
      const [previous, current] = await Promise.all([
        this.repository.meals(userId, shiftDate(from, -7), from),
        this.repository.meals(userId, from, shiftDate(from, 7)),
      ])
      const planned: MealInput[] = []
      for (const meal of previous) {
        if (!meal.date) continue
        const date = shiftDate(meal.date, 7)
        if (
          current.some(
            (existing) =>
              existing.date === date &&
              existing.title === meal.title &&
              existing.slot === meal.slot,
          )
        )
          continue
        if ([...current, ...planned].filter((entry) => entry.date === date).length >= 20) continue
        planned.push({ date, title: meal.title, slot: meal.slot })
      }
      return { copied: planned.length ? await this.repository.copyMeals(userId, planned) : 0 }
    })
  }
}
