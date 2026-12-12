import { EmailUnsubscribeController } from './email-unsubscribe.controller.js'
import { EmailUnsubscribeRepository } from './email-unsubscribe.repository.js'
import { EmailUnsubscribeService } from './email-unsubscribe.service.js'
import { Module } from '@nestjs/common'
import { DatabaseModule } from '../database/database.module.js'
import { EmailDeliveriesRepository } from './email-deliveries.repository.js'
import { LoggingModule } from '../http/logging.module.js'
import { EmailTransport } from './email-transport.js'
import { EmailWebhookController } from './email-webhook.controller.js'
import { EmailWebhookService } from './email-webhook.service.js'
import { EmailService } from './email.service.js'

@Module({
  imports: [DatabaseModule, LoggingModule],
  controllers: [EmailWebhookController, EmailUnsubscribeController],
  providers: [
    EmailUnsubscribeService,
    EmailUnsubscribeRepository,
    EmailTransport,
    EmailService,
    EmailDeliveriesRepository,
    EmailWebhookService,
  ],
  exports: [EmailTransport, EmailService, EmailDeliveriesRepository],
})
export class EmailModule {}
