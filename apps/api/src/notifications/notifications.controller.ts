import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common'
import { Type } from 'class-transformer'
import { IsBoolean, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator'
import type { Identity } from '../auth/auth.types.js'
import { CurrentUser } from '../auth/current-user.decorator.js'
import { SessionGuard } from '../auth/session.guard.js'
import { NotificationsService } from './notifications.service.js'
import type { NotificationPage } from './notifications.service.js'
import type { NotificationChannels } from './notifications.repository.js'

class NotificationQuery {
  @Type(() => Number) @IsInt() @Min(1) @Max(50) limit = 20
  @IsOptional() @IsUUID() before?: string
}

class UpdateChannels {
  @IsBoolean() declare inApp: boolean
  @IsBoolean() declare email: boolean
}

@Controller('notifications')
@UseGuards(SessionGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(
    @CurrentUser() user: Identity,
    @Query() query: NotificationQuery,
  ): Promise<NotificationPage> {
    return this.notifications.list(user.id, query.limit, query.before)
  }

  @Get('unread')
  unread(@CurrentUser() user: Identity): Promise<{ unread: number }> {
    return this.notifications.unread(user.id)
  }

  @Get('preferences')
  preferences(@CurrentUser() user: Identity): Promise<NotificationChannels> {
    return this.notifications.preferences(user.id)
  }

  @Put('preferences')
  update(
    @CurrentUser() user: Identity,
    @Body() channels: UpdateChannels,
  ): Promise<NotificationChannels> {
    return this.notifications.writePreferences(user.id, channels)
  }

  @Put('read')
  @HttpCode(204)
  markAll(@CurrentUser() user: Identity): Promise<void> {
    return this.notifications.markRead(user.id)
  }

  @Put(':id/read')
  @HttpCode(204)
  mark(@CurrentUser() user: Identity, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.notifications.markRead(user.id, id)
  }
}
