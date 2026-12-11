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
import { MoneyRange, WriteBudget, WriteMoney, WritePayment } from './money.dto.js'
import { MoneyService } from './money.service.js'
import type { MoneyEntry, MoneyPeriod } from './money.types.js'

@Controller('money')
@UseGuards(SessionGuard)
export class MoneyController {
  constructor(private readonly money: MoneyService) {}

  @Get()
  period(@CurrentUser() user: Identity, @Query() range: MoneyRange): Promise<MoneyPeriod> {
    return this.money.period(user.id, range)
  }

  @Get('entries/:id')
  entry(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MoneyEntry> {
    return this.money.entry(user.id, id)
  }

  @Post('entries')
  @HttpCode(204)
  create(@CurrentUser() user: Identity, @Body() input: WriteMoney): Promise<void> {
    return this.money.save(user.id, input)
  }

  @Put('entries/:id')
  @HttpCode(204)
  replace(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: WriteMoney,
  ): Promise<void> {
    return this.money.save(user.id, input, id)
  }

  @Delete('entries/:id')
  @HttpCode(204)
  remove(@CurrentUser() user: Identity, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.money.remove(user.id, id)
  }

  @Put('entries/:id/payment')
  @HttpCode(204)
  pay(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: WritePayment,
  ): Promise<void> {
    return this.money.payment(user.id, id, input.date, true)
  }

  @Delete('entries/:id/payment/:date')
  @HttpCode(204)
  reopen(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date') date: string,
  ): Promise<void> {
    return this.money.payment(user.id, id, date, false)
  }

  @Put('budget')
  @HttpCode(204)
  budget(@CurrentUser() user: Identity, @Body() input: WriteBudget): Promise<void> {
    return this.money.budget(user.id, input)
  }
}
