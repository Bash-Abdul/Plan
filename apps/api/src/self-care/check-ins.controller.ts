import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common'
import type { Identity } from '../auth/auth.types.js'
import { CurrentUser } from '../auth/current-user.decorator.js'
import { SessionGuard } from '../auth/session.guard.js'
import { CheckInInput, CheckInRange } from './check-ins.dto.js'
import type { CheckIn } from './check-ins.dto.js'
import { CheckInsService } from './check-ins.service.js'

@Controller('self-care/check-ins')
@UseGuards(SessionGuard)
export class CheckInsController {
  constructor(private readonly checkIns: CheckInsService) {}

  @Get() history(@CurrentUser() user: Identity, @Query() dates: CheckInRange): Promise<CheckIn[]> {
    return this.checkIns.list(user.id, dates.from, dates.to)
  }

  @Patch(':date') @HttpCode(204) updateMetrics(
    @CurrentUser() user: Identity,
    @Param('date') date: string,
    @Body() input: CheckInInput,
  ): Promise<void> {
    return this.checkIns.updateMetrics(user.id, date, input)
  }

  @Put(':date') @HttpCode(204) save(
    @CurrentUser() user: Identity,
    @Param('date') date: string,
    @Body() input: CheckInInput,
  ): Promise<void> {
    return this.checkIns.save(user.id, date, input)
  }
}
