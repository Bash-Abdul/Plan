import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  PreconditionFailedException,
  Req,
  UseGuards,
} from '@nestjs/common'
import { Equals, IsString, Length } from 'class-validator'
import type { Request } from 'express'
import { CurrentUser } from '../auth/current-user.decorator.js'
import type { Identity } from '../auth/auth.types.js'
import { authenticationHeaders } from '../auth/request-credentials.js'
import { SessionGuard } from '../auth/session.guard.js'
import { AccountDataService } from './account-data.service.js'

class DeleteAccount {
  @IsString() @Length(1, 128) declare password: string
  @Equals('DELETE') declare confirmation: 'DELETE'
}

@Controller('users/me')
@UseGuards(SessionGuard)
export class AccountDataController {
  constructor(private readonly data: AccountDataService) {}

  @Get('export')
  @Header('Content-Type', 'application/json; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="dayfold-account.json"')
  export(@CurrentUser() user: Identity): Promise<string> {
    return this.data.export(user.id)
  }

  @Delete('account')
  @HttpCode(204)
  delete(
    @CurrentUser() user: Identity,
    @Req() request: Request,
    @Body() body: DeleteAccount,
  ): Promise<void> {
    if (request.get('X-Dayfold-Account') !== user.id)
      throw new PreconditionFailedException('Confirm the signed-in account')
    return this.data.delete(user.id, authenticationHeaders(request), body.password)
  }
}
