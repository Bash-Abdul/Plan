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
import { ApiBearerAuth, ApiCookieAuth, ApiTags } from '@nestjs/swagger'
import { SetOccurrence } from '../recurrence/recurrence.dto.js'
import type { Identity } from '../auth/auth.types.js'
import { CurrentUser } from '../auth/current-user.decorator.js'
import { SessionGuard } from '../auth/session.guard.js'
import { CalendarRange, WriteEvent } from './calendar.dto.js'
import { CalendarService } from './calendar.service.js'
import type { EventView } from './calendar.types.js'

@ApiTags('Calendar')
@ApiBearerAuth()
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('calendar')
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  @Get()
  list(
    @CurrentUser() user: Identity,
    @Query() range: CalendarRange,
  ): ReturnType<CalendarService['list']> {
    return this.calendar.list(user.id, range)
  }

  @Get('events/:id')
  get(@CurrentUser() user: Identity, @Param('id', ParseUUIDPipe) id: string): Promise<EventView> {
    return this.calendar.get(user.id, id)
  }

  @Post('events')
  create(@CurrentUser() user: Identity, @Body() input: WriteEvent): Promise<EventView> {
    return this.calendar.create(user.id, input)
  }

  @Put('events/:id')
  replace(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: WriteEvent,
  ): Promise<EventView> {
    return this.calendar.replace(user.id, id, input)
  }

  @Put('events/:id/occurrences/:date')
  @HttpCode(204)
  occurrence(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date') date: string,
    @Body() input: SetOccurrence,
  ): Promise<void> {
    return this.calendar.setOccurrence(user.id, id, date, input.state)
  }

  @Delete('events/:id')
  @HttpCode(204)
  remove(@CurrentUser() user: Identity, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.calendar.remove(user.id, id)
  }
}
