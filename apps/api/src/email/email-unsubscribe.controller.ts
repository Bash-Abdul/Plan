import { Body, Controller, Get, Header, HttpCode, Param, Post } from '@nestjs/common'
import { Equals } from 'class-validator'
import { EmailUnsubscribeService } from './email-unsubscribe.service.js'

class OneClickUnsubscribe {
  @Equals('One-Click') declare ['List-Unsubscribe']: 'One-Click'
}

@Controller('email/unsubscribe')
export class EmailUnsubscribeController {
  constructor(private readonly email: EmailUnsubscribeService) {}

  @Get(':token')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Referrer-Policy', 'no-referrer')
  confirm(@Param('token') token: string): string {
    const markup = this.email.canConfirm(token)
      ? '<form method="post"><button name="List-Unsubscribe" value="One-Click">Turn off these emails</button></form>'
      : '<p>You can change emails from Dayfold notification settings.</p>'
    return (
      '<!doctype html><html lang="en"><title>Dayfold email preferences</title><main>' +
      '<h1>Dayfold email preferences</h1>' +
      markup +
      '</main></html>'
    )
  }

  @Post(':token')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Referrer-Policy', 'no-referrer')
  @HttpCode(200)
  async unsubscribe(
    @Param('token') token: string,
    @Body() _input: OneClickUnsubscribe,
  ): Promise<string> {
    await this.email.unsubscribe(token)
    return (
      '<!doctype html><html lang="en"><title>Dayfold email preferences</title><main>' +
      '<h1>Dayfold email preferences</h1><p>Your request has been processed.</p></main></html>'
    )
  }
}
