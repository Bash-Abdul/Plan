import { Body, Controller, Get, Patch, Put, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiCookieAuth, ApiTags } from '@nestjs/swagger'
import type { Identity } from '../auth/auth.types.js'
import { CurrentUser } from '../auth/current-user.decorator.js'
import { SessionGuard } from '../auth/session.guard.js'
import { UsersService } from './users.service.js'
import { ReplaceModules, UpdateLifeSpaces, UpdatePreferences } from './workspace.dto.js'
import type {
  LifeSpacePreferences,
  Preferences,
  WorkspaceConfiguration,
} from './workspace.types.js'

@ApiTags('Users')
@ApiBearerAuth()
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('users/me')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  me(@CurrentUser() user: Identity): { user: Identity } {
    return { user }
  }

  @Get('preferences')
  getPreferences(@CurrentUser() user: Identity): Promise<Preferences> {
    return this.users.getPreferences(user.id)
  }

  @Patch('preferences')
  updatePreferences(
    @CurrentUser() user: Identity,
    @Body() input: UpdatePreferences,
  ): Promise<Preferences> {
    return this.users.updatePreferences(user.id, input)
  }

  @Put('onboarding')
  completeOnboarding(@CurrentUser() user: Identity): Promise<Preferences> {
    return this.users.completeOnboarding(user.id)
  }

  @Get('life-spaces')
  getLifeSpaces(@CurrentUser() user: Identity): Promise<LifeSpacePreferences> {
    return this.users.getLifeSpaces(user.id)
  }

  @Put('life-spaces')
  updateLifeSpaces(
    @CurrentUser() user: Identity,
    @Body() input: UpdateLifeSpaces,
  ): Promise<LifeSpacePreferences> {
    return this.users.updateLifeSpaces(user.id, input.visible)
  }

  @Get('modules')
  getModules(@CurrentUser() user: Identity): Promise<WorkspaceConfiguration> {
    return this.users.getModules(user.id)
  }

  @Put('modules')
  replaceModules(
    @CurrentUser() user: Identity,
    @Body() input: ReplaceModules,
  ): Promise<WorkspaceConfiguration> {
    return this.users.replaceModules(user.id, input)
  }
}
