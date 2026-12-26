export interface ShoppingList {
  id: string
  title: string
  scheduledDate: string | null
}

export interface ShoppingListSummary extends ShoppingList {
  purchased: number
  total: number
}

export interface GroceryItem {
  id: string
  title: string
  quantity: string | null
  unit: string | null
  category: string | null
  purchased: boolean
}

export interface ShoppingListDetail extends ShoppingList {
  items: GroceryItem[]
}

export interface Meal {
  id: string
  title: string
  slot: string
  date: string | null
}

export interface WeeklyMeals {
  saved: Meal[]
  planned: Meal[]
  truncated: boolean
}

export function groceryView(params: URLSearchParams): 'shopping' | 'meals' {
  const view = params.get('view')
  if (view === 'shopping' || view === 'meals') return view
  const add = params.get('add')
  if (add === 'meal' || (params.has('date') && !params.has('list') && !add)) return 'meals'
  return 'shopping'
}
