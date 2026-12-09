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
import type { Identity } from '../auth/auth.types.js'
import { CurrentUser } from '../auth/current-user.decorator.js'
import { SessionGuard } from '../auth/session.guard.js'
import { SetOccurrence } from '../recurrence/recurrence.dto.js'
import { RulesRange, SetStepCompletion, WriteRule } from './routines.dto.js'
import { RoutinesService } from './routines.service.js'
import type { Rule } from './routines.types.js'

@ApiTags('Rules and routines')
@ApiBearerAuth()
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('rules')
export class RoutinesController {
  constructor(private readonly rules: RoutinesService) {}

  @Get()
  list(
    @CurrentUser() user: Identity,
    @Query() range: RulesRange,
  ): ReturnType<RoutinesService['list']> {
    return this.rules.list(user.id, range)
  }

  @Get(':id')
  get(@CurrentUser() user: Identity, @Param('id', ParseUUIDPipe) id: string): Promise<Rule> {
    return this.rules.get(user.id, id)
  }

  @Post()
  create(@CurrentUser() user: Identity, @Body() input: WriteRule): Promise<Rule> {
    return this.rules.create(user.id, input)
  }

  @Put(':id')
  edit(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: WriteRule,
  ): Promise<Rule> {
    return this.rules.replace(user.id, id, input)
  }

  @Put(':id/occurrences/:date')
  @HttpCode(204)
  occurrence(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date') date: string,
    @Body() input: SetOccurrence,
  ): Promise<void> {
    return this.rules.setOccurrence(user.id, id, date, input.state)
  }

  @Put(':id/occurrences/:date/steps/:stepId')
  @HttpCode(204)
  step(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date') date: string,
    @Param('stepId', ParseUUIDPipe) stepId: string,
    @Body() input: SetStepCompletion,
  ): Promise<void> {
    return this.rules.setStep(user.id, id, date, stepId, input.completed)
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@CurrentUser() user: Identity, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.rules.remove(user.id, id)
  }
}
