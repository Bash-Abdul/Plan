import { Controller, Get, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiCookieAuth, ApiTags } from '@nestjs/swagger'
import { IsOptional, Matches } from 'class-validator'
import type { Identity } from '../auth/auth.types.js'
import { CurrentUser } from '../auth/current-user.decorator.js'
import { SessionGuard } from '../auth/session.guard.js'
import { DATE_PATTERN } from '../planner/dates.js'
import { TodayService } from './today.service.js'
import type { TodayView } from './today.service.js'

class TodayQuery {
  @IsOptional()
  @Matches(DATE_PATTERN)
  date?: string
}

@ApiTags('Today')
@ApiBearerAuth()
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('today')
export class TodayController {
  constructor(private readonly today: TodayService) {}

  @Get()
  get(@CurrentUser() user: Identity, @Query() query: TodayQuery): Promise<TodayView> {
    return this.today.get(user.id, query.date)
  }
}
