import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common'
import { CurrentUser } from '../auth/current-user.decorator.js'
import type { Identity } from '../auth/auth.types.js'
import { SessionGuard } from '../auth/session.guard.js'
import {
  WriteShoppingList,
  MealWeek,
  PurchaseItem,
  ReorderItems,
  WriteMeal,
  WriteShoppingItem,
} from './grocery.dto.js'
import { GroceryService } from './grocery.service.js'
import type { Meal, ShoppingItem, ShoppingList, ShoppingListSummary } from './grocery.types.js'

@Controller('groceries')
@UseGuards(SessionGuard)
export class GroceryController {
  constructor(private readonly groceries: GroceryService) {}

  @Get('lists') lists(@CurrentUser() user: Identity): Promise<ShoppingListSummary[]> {
    return this.groceries.lists(user.id)
  }
  @Post('lists') create(
    @CurrentUser() user: Identity,
    @Body() input: WriteShoppingList,
  ): Promise<ShoppingList> {
    return this.groceries.createList(user.id, input.title, undefined, input.scheduledDate)
  }
  @Get('lists/:listId') list(
    @CurrentUser() user: Identity,
    @Param('listId', ParseUUIDPipe) id: string,
  ): ReturnType<GroceryService['list']> {
    return this.groceries.list(user.id, id)
  }
  @Put('lists/:listId') rename(
    @CurrentUser() user: Identity,
    @Param('listId', ParseUUIDPipe) id: string,
    @Body() input: WriteShoppingList,
  ): Promise<ShoppingList> {
    return this.groceries.renameList(user.id, id, input.title, input.scheduledDate)
  }
  @Post('lists/:listId/copy') copy(
    @CurrentUser() user: Identity,
    @Param('listId', ParseUUIDPipe) id: string,
    @Body() input: WriteShoppingList,
  ): Promise<ShoppingList> {
    return this.groceries.createList(user.id, input.title, id, input.scheduledDate)
  }
  @Delete('lists/:listId') @HttpCode(204) remove(
    @CurrentUser() user: Identity,
    @Param('listId', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.groceries.removeList(user.id, id)
  }
  @Post('lists/:listId/items') add(
    @CurrentUser() user: Identity,
    @Param('listId', ParseUUIDPipe) list: string,
    @Body() input: WriteShoppingItem,
  ): Promise<ShoppingItem> {
    return this.groceries.createItem(user.id, list, input)
  }
  @Put('lists/:listId/items/order') @HttpCode(204) reorder(
    @CurrentUser() user: Identity,
    @Param('listId', ParseUUIDPipe) list: string,
    @Body() input: ReorderItems,
  ): Promise<void> {
    return this.groceries.reorder(user.id, list, input.itemIds)
  }
  @Put('lists/:listId/items/:id') item(
    @CurrentUser() user: Identity,
    @Param('listId', ParseUUIDPipe) list: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: WriteShoppingItem,
  ): Promise<ShoppingItem> {
    return this.groceries.editItem(user.id, list, id, input)
  }
  @Patch('lists/:listId/items/:id/purchase') purchase(
    @CurrentUser() user: Identity,
    @Param('listId', ParseUUIDPipe) list: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: PurchaseItem,
  ): Promise<ShoppingItem> {
    return this.groceries.purchase(user.id, list, id, input.purchased)
  }
  @Delete('lists/:listId/items/:id') @HttpCode(204) deleteItem(
    @CurrentUser() user: Identity,
    @Param('listId', ParseUUIDPipe) list: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.groceries.removeItem(user.id, list, id)
  }
  @Get('meals') meals(
    @CurrentUser() user: Identity,
    @Query() input: MealWeek,
  ): ReturnType<GroceryService['meals']> {
    return this.groceries.meals(user.id, input.from)
  }
  @Post('meals') createMeal(
    @CurrentUser() user: Identity,
    @Body() input: WriteMeal,
  ): Promise<Meal> {
    return this.groceries.saveMeal(user.id, input)
  }
  @Post('meals/copy-week') @HttpCode(200) copyWeek(
    @CurrentUser() user: Identity,
    @Body() input: MealWeek,
  ): ReturnType<GroceryService['copyPreviousWeek']> {
    return this.groceries.copyPreviousWeek(user.id, input.from)
  }
  @Put('meals/:id') editMeal(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: WriteMeal,
  ): Promise<Meal> {
    return this.groceries.saveMeal(user.id, input, id)
  }
  @Delete('meals/:id') @HttpCode(204) deleteMeal(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.groceries.deleteMeal(user.id, id)
  }
}
