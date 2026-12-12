import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common'
import { CurrentUser } from '../auth/current-user.decorator.js'
import type { Identity } from '../auth/auth.types.js'
import { SessionGuard } from '../auth/session.guard.js'
import { AssistancePreferencesService } from './assistance-preferences.service.js'
import { WriteAssistancePreferences } from './assistance.dto.js'
import { AssistanceService } from './assistance.service.js'
import type { AssistanceInsight, AssistancePreferences } from './assistance.types.js'

@Controller('assistance')
@UseGuards(SessionGuard)
export class AssistanceController {
  constructor(
    private readonly preferences: AssistancePreferencesService,
    private readonly assistance: AssistanceService,
  ) {}

  @Get('insights')
  insights(@CurrentUser() user: Identity): Promise<{ items: AssistanceInsight[] }> {
    return this.assistance.insights(user.id)
  }

  @Get('push/notice/:id')
  @Header('Cache-Control', 'no-store')
  pushNotice(
    @CurrentUser() user: Identity,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<{ href: string }> {
    return this.assistance.pushNotice(user.id, id)
  }

  @Get('introduction')
  introduction(@CurrentUser() user: Identity): Promise<{ show: boolean }> {
    return this.preferences.introduction(user.id)
  }

  @Post('introduction/dismiss')
  @HttpCode(204)
  dismissIntroduction(@CurrentUser() user: Identity): Promise<void> {
    return this.preferences.dismissIntroduction(user.id)
  }

  @Get('preferences')
  getPreferences(@CurrentUser() user: Identity): Promise<AssistancePreferences> {
    return this.preferences.get(user.id)
  }

  @Put('preferences')
  savePreferences(
    @CurrentUser() user: Identity,
    @Body() input: WriteAssistancePreferences,
  ): Promise<AssistancePreferences> {
    return this.preferences.save(user.id, input)
  }
}
