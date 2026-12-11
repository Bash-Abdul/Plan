import { BadRequestException, Controller, HttpCode, Post, Req } from '@nestjs/common'
import type { Request } from 'express'
import { EmailWebhookService } from './email-webhook.service.js'

@Controller('webhooks')
export class EmailWebhookController {
  constructor(private readonly webhook: EmailWebhookService) {}

  @Post('resend')
  @HttpCode(204)
  receive(@Req() request: Request): Promise<void> {
    const id = request.get('svix-id')
    const timestamp = request.get('svix-timestamp')
    const signature = request.get('svix-signature')
    if (
      !Buffer.isBuffer(request.body) ||
      !id ||
      !/^[\w-]{1,120}$/.test(id) ||
      !timestamp ||
      !signature
    )
      throw new BadRequestException('Missing webhook signature')
    return this.webhook.accept(request.body.toString('utf8'), { id, timestamp, signature })
  }
}
