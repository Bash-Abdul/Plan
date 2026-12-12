import type { Logger } from 'pino'
import { API_LOGGER } from '../http/request-logging.js'
import { Inject, Injectable } from '@nestjs/common'
import { Resend } from 'resend'
import { ENV } from '../config/environment.js'
import type { Environment } from '../config/environment.js'

export interface EmailMessage {
  to: string
  subject: string
  html: string
  text: string
  key: string
  headers?: Record<string, string>
}

export class ProviderError extends Error {
  constructor(readonly retryable: boolean) {
    super('Email provider rejected the request')
  }
}

@Injectable()
export class EmailTransport {
  private readonly client: Resend | null
  private readonly captured: EmailMessage[] = []

  constructor(
    @Inject(ENV) private readonly env: Environment,
    @Inject(API_LOGGER) private readonly logger: Logger,
  ) {
    this.client = env.email.provider === 'resend' ? new Resend(env.email.key) : null
  }

  async send(message: EmailMessage): Promise<string> {
    if (!this.client) {
      if (this.env.mode === 'test') {
        this.captured.push(message)
        if (this.captured.length > 100) this.captured.shift()
      }
      return 'captured:' + message.key
    }
    const started = Date.now()
    const result = await this.client.emails.send(
      {
        from: this.env.email.from,
        to: message.to,
        subject: message.subject,
        html: message.html,
        text: message.text,
        headers: message.headers,
      },
      { idempotencyKey: message.key },
    )
    if (result.error) {
      const status = result.error.statusCode
      const retryable = !status || status >= 500 || status === 429 || status === 409
      this.logger.warn(
        {
          provider: 'email',
          outcome: retryable ? 'retryable' : 'rejected',
          durationMs: Date.now() - started,
        },
        'Email provider response',
      )
      throw new ProviderError(retryable)
    }
    this.logger.info(
      { provider: 'email', outcome: 'accepted', durationMs: Date.now() - started },
      'Email provider response',
    )
    return result.data.id
  }

  testMessages(): readonly EmailMessage[] {
    return this.captured.slice()
  }

  verifyWebhook(
    payload: string,
    headers: { id: string; timestamp: string; signature: string },
  ): unknown {
    if (!this.env.email.webhook) throw new Error('Webhook unavailable')
    return (this.client ?? new Resend('test-only')).webhooks.verify({
      payload,
      headers,
      webhookSecret: this.env.email.webhook,
    })
  }
}
