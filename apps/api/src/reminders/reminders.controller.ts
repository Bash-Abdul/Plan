import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common'
import type { Identity } from '../auth/auth.types.js'
import { CurrentUser } from '../auth/current-user.decorator.js'
import { SessionGuard } from '../auth/session.guard.js'
import { ReminderSourceQuery, ReminderTiming, WriteReminder } from './reminder.dto.js'
import { RemindersService } from './reminders.service.js'

@Controller('reminders')
@UseGuards(SessionGuard)
export class RemindersController {
  constructor(private readonly reminders: RemindersService) {}

  @Get()
  list(
    @CurrentUser() user: Identity,
    @Query() query: ReminderSourceQuery,
  ): ReturnType<RemindersService['list']> {
    return this.reminders.list(user.id, query.source, query.sourceId)
  }

  @Post()
  create(
    @CurrentUser() user: Identity,
    @Body() input: WriteReminder,
  ): ReturnType<RemindersService['create']> {
    return this.reminders.create(user.id, input)
  }

  @Put(':id')
  replace(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: ReminderTiming,
  ): ReturnType<RemindersService['replace']> {
    return this.reminders.replace(user.id, id, input)
  }

  @Delete(':id')
  @HttpCode(204)
  cancel(@CurrentUser() user: Identity, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.reminders.cancel(user.id, id)
  }
}
