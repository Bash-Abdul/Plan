export interface ShoppingList {
  id: string
  title: string
  scheduledDate: string | null
}
export interface ShoppingListSummary extends ShoppingList {
  purchased: number
  total: number
}

export interface ShoppingItemInput {
  title: string
  quantity: string | null
  unit: string | null
  category: string | null
}
export interface ShoppingItem extends ShoppingItemInput {
  id: string
  purchased: boolean
  position: number
}
export interface MealInput {
  title: string
  slot: string
  date: string | null
}
export interface Meal extends MealInput {
  id: string
}
