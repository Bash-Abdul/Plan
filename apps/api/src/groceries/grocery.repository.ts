import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import type {
  Meal,
  MealInput,
  ShoppingItem,
  ShoppingItemInput,
  ShoppingList,
  ShoppingListSummary,
} from './grocery.types.js'

const listFields = { id: true, title: true, scheduledDate: true } as const
const itemFields = {
  id: true,
  title: true,
  category: true,
  quantity: true,
  unit: true,
  purchased: true,
  position: true,
} as const
const mealFields = { id: true, title: true, slot: true, date: true } as const

@Injectable()
export class GroceryRepository {
  constructor(private readonly database: Database) {}

  atomically<T>(operation: () => Promise<T>): Promise<T> {
    return this.database.transaction(operation)
  }

  lists(userId: string, range?: { from: string; to: string }): Promise<ShoppingListSummary[]> {
    const from = range?.from ?? null
    const to = range?.to ?? null
    return this.database.persistence.$queryRaw<ShoppingListSummary[]>`
      SELECT list.id, list.title, list."scheduledDate", count(item.id)::int AS total,
        count(item.id) FILTER (WHERE item.purchased)::int AS purchased
      FROM "GroceryList" list
      LEFT JOIN "GroceryItem" item ON item."listId" = list.id
      WHERE list."userId" = ${userId}
        AND (${from}::text IS NULL OR (list."scheduledDate" >= ${from} AND list."scheduledDate" < ${to}))
      GROUP BY list.id
      ORDER BY list."createdAt", list.id
      LIMIT 50
    `
  }

  async lockLists(userId: string): Promise<void> {
    await this.database.persistence.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`
  }

  async lockList(userId: string, id: string): Promise<boolean> {
    const rows = await this.database.persistence.$queryRaw<{ id: string }[]>`
      SELECT id FROM "GroceryList" WHERE id = ${id}::uuid AND "userId" = ${userId} FOR UPDATE
    `
    return rows.length > 0
  }

  getList(userId: string, id: string): Promise<ShoppingList | null> {
    return this.database.persistence.groceryList.findUnique({
      where: { id, userId },
      select: listFields,
    })
  }

  addList(userId: string, title: string, scheduledDate?: string | null): Promise<ShoppingList> {
    return this.database.persistence.groceryList.create({
      data: { userId, title, scheduledDate },
      select: listFields,
    })
  }

  renameList(
    userId: string,
    id: string,
    title: string,
    scheduledDate?: string | null,
  ): Promise<ShoppingList> {
    return this.database.persistence.groceryList.update({
      where: { userId, id },
      data: { title, scheduledDate },
      select: listFields,
    })
  }

  async removeList(userId: string, id: string): Promise<void> {
    await this.database.persistence.groceryList.delete({ where: { userId, id } })
  }

  items(listId: string): Promise<ShoppingItem[]> {
    return this.database.persistence.groceryItem.findMany({
      where: { listId },
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
      take: 100,
      select: itemFields,
    })
  }

  addItem(listId: string, item: ShoppingItemInput, position: number): Promise<ShoppingItem> {
    return this.database.persistence.groceryItem.create({
      data: { listId, position, ...item },
      select: itemFields,
    })
  }

  async copyItems(listId: string, items: ShoppingItem[]): Promise<void> {
    await this.database.persistence.groceryItem.createMany({
      data: items.map(({ title, category, quantity, unit }, position) => ({
        listId,
        title,
        category,
        quantity,
        unit,
        position,
      })),
    })
  }

  editItem(
    listId: string,
    id: string,
    change: ShoppingItemInput | { purchased: boolean } | { position: number },
  ): Promise<ShoppingItem> {
    return this.database.persistence.groceryItem.update({
      where: { listId, id },
      data: change,
      select: itemFields,
    })
  }

  async removeItem(listId: string, id: string): Promise<void> {
    await this.database.persistence.groceryItem.delete({ where: { listId, id } })
  }

  meals(userId: string, from: string, to: string): Promise<Meal[]> {
    return this.database.persistence.mealPlan.findMany({
      where: { userId, date: { gte: from, lt: to } },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      take: 141,
      select: mealFields,
    })
  }

  savedMeals(userId: string): Promise<Meal[]> {
    return this.database.persistence.mealPlan.findMany({
      where: { userId, date: null },
      orderBy: [{ title: 'asc' }, { id: 'asc' }],
      take: 100,
      select: mealFields,
    })
  }

  addMeal(userId: string, input: MealInput): Promise<Meal> {
    return this.database.persistence.mealPlan.create({
      data: { userId, ...input },
      select: mealFields,
    })
  }

  getMeal(userId: string, id: string): Promise<Meal | null> {
    return this.database.persistence.mealPlan.findUnique({
      where: { userId, id },
      select: mealFields,
    })
  }

  editMeal(userId: string, id: string, input: MealInput): Promise<Meal> {
    return this.database.persistence.mealPlan.update({
      where: { userId, id },
      data: input,
      select: mealFields,
    })
  }

  async removeMeal(userId: string, id: string): Promise<boolean> {
    return (
      (await this.database.persistence.mealPlan.deleteMany({ where: { userId, id } })).count > 0
    )
  }

  async copyMeals(userId: string, meals: MealInput[]): Promise<number> {
    return (
      await this.database.persistence.mealPlan.createMany({
        data: meals.map((meal) => ({ userId, ...meal })),
        skipDuplicates: true,
      })
    ).count
  }
}
