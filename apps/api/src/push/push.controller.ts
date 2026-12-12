import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common'
import { CurrentUser } from '../auth/current-user.decorator.js'
import type { Identity } from '../auth/auth.types.js'
import { SessionGuard } from '../auth/session.guard.js'
import { PushDeviceParams, PushSubscriptionInput } from './push.dto.js'
import { PushService } from './push.service.js'

@Controller('push')
@UseGuards(SessionGuard)
export class PushController {
  constructor(private readonly push: PushService) {}

  @Get('configuration')
  configuration(): { publicKey: string | null } {
    return this.push.configuration()
  }

  @Post('subscriptions')
  subscribe(
    @CurrentUser() user: Identity,
    @Body() input: PushSubscriptionInput,
  ): Promise<{ id: string }> {
    return this.push.subscribe(user.id, input)
  }

  @Get('subscriptions/:id')
  check(
    @CurrentUser() user: Identity,
    @Param() { id }: PushDeviceParams,
  ): Promise<{ registered: boolean }> {
    return this.push.owns(user.id, id)
  }

  @Delete('subscriptions/:id')
  @HttpCode(204)
  remove(@CurrentUser() user: Identity, @Param() { id }: PushDeviceParams): Promise<void> {
    return this.push.remove(user.id, id)
  }
}
