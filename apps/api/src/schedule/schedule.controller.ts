import { Controller, Get, Query, UseGuards } from '@nestjs/common'
import { CurrentUser } from '../auth/current-user.decorator.js'
import type { Identity } from '../auth/auth.types.js'
import { SessionGuard } from '../auth/session.guard.js'
import { CalendarRange } from '../calendar/calendar.dto.js'
import { ScheduleService } from './schedule.service.js'
import type { ScheduleView } from './schedule.types.js'

@Controller('schedule')
@UseGuards(SessionGuard)
export class ScheduleController {
  constructor(private readonly schedule: ScheduleService) {}

  @Get()
  list(@CurrentUser() user: Identity, @Query() range: CalendarRange): Promise<ScheduleView> {
    return this.schedule.list(user.id, range)
  }
}
