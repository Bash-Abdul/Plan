import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator'
import { DATE_PATTERN } from '../planner/dates.js'

export class GroceryTitle {
  @IsString() @MaxLength(120) declare title: string
}

export class WriteShoppingItem extends GroceryTitle {
  @IsOptional() @Matches(/^(?:0|[1-9]\d{0,6})(?:\.\d{1,3})?$/) quantity?: string | null
  @IsOptional() @IsString() @MaxLength(30) unit?: string | null
  @IsOptional() @IsString() @MaxLength(60) category?: string | null
}

export class PurchaseItem {
  @IsBoolean() declare purchased: boolean
}

export class ReorderItems {
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  declare itemIds: string[]
}

export class MealWeek {
  @Matches(DATE_PATTERN) declare from: string
}

export class WriteMeal extends GroceryTitle {
  @IsString() @MaxLength(50) declare slot: string
  @IsOptional() @Matches(DATE_PATTERN) date?: string | null
}

export class WriteShoppingList extends GroceryTitle {
  @IsOptional() @Matches(DATE_PATTERN) scheduledDate?: string | null
}
