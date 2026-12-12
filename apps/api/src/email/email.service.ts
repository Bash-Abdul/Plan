import { randomUUID } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import { render } from '@react-email/render'
import { createElement as element } from 'react'
import type { Logger } from 'pino'
import { ENV } from '../config/environment.js'
import type { Environment } from '../config/environment.js'
import { failureDiagnostics } from '../http/failure-diagnostics.js'
import { API_LOGGER } from '../http/request-logging.js'
import { EmailUnsubscribeService } from './email-unsubscribe.service.js'
import { EmailTransport } from './email-transport.js'

const copy = {
  verify: {
    subject: 'Verify your Dayfold email',
    text: 'Confirm this address for your Dayfold account.',
    button: 'Verify email',
  },
  reset: {
    subject: 'Reset your Dayfold password',
    text: 'Use this link within 30 minutes to choose a new password.',
    button: 'Reset password',
  },
  passwordChanged: {
    subject: 'Your Dayfold password changed',
    text: 'Your password was reset and your previous sessions were signed out. If this wasn’t you, reset your password again and review your email account security.',
    button: 'Open account settings',
  },
  reminder: {
    subject: 'A planner reminder from Dayfold',
    text: 'Open Dayfold to see what you planned.',
    button: 'Open Dayfold',
  },
} as const

type EmailKind = keyof typeof copy

@Injectable()
export class EmailService {
  private readonly securityTasks = new Set<Promise<void>>()

  constructor(
    @Inject(ENV) private readonly env: Environment,
    @Inject(API_LOGGER) private readonly logger: Logger,
    private readonly transport: EmailTransport,
    private readonly unsubscribe: EmailUnsubscribeService,
  ) {}

  private async send(
    kind: EmailKind,
    to: string,
    url: string,
    key: string,
    unsubscribe?: string,
  ): Promise<string> {
    const { subject, text, button } = copy[kind]
    const html = await render(
      element(
        'html',
        { lang: 'en' },
        element(
          'body',
          { style: { margin: '32px', fontFamily: 'Georgia, serif', color: '#352c25' } },
          element(
            'main',
            { style: { background: '#faf1e4', padding: '24px', borderRadius: '16px' } },
            element('h1', null, subject),
            element('p', null, text),
            element('p', null, element('a', { href: url }, button)),
            kind === 'reminder' || kind === 'passwordChanged'
              ? null
              : element('p', null, 'If you did not request this, you can ignore this email.'),
            unsubscribe
              ? element('p', null, element('a', { href: unsubscribe }, 'Unsubscribe'))
              : null,
          ),
        ),
      ),
    )
    return this.transport.send({
      to,
      subject,
      html,
      key,
      headers: unsubscribe ? this.unsubscribeHeaders(unsubscribe) : undefined,
      text: [text, url, ...(unsubscribe ? ['Unsubscribe: ' + unsubscribe] : [])].join('\n\n'),
    })
  }

  accountLink(kind: 'verify' | 'reset', to: string, providerUrl: string): void {
    const url = new URL(providerUrl)
    const path = kind === 'verify' ? '/verify-email?verified=1' : '/reset-password'
    url.searchParams.set('callbackURL', this.env.email.webOrigin + path)
    this.sendSecurity(kind, to, url.toString())
  }

  passwordChanged(to: string): void {
    this.sendSecurity('passwordChanged', to, this.env.email.webOrigin + '/settings/profile')
  }

  private sendSecurity(kind: Exclude<EmailKind, 'reminder'>, to: string, url: string): void {
    const operation = this.send(kind, to, url, randomUUID())
      .then(() => undefined)
      .catch((error: unknown) => {
        this.logger.warn({ kind, ...failureDiagnostics(error) }, 'Account email delivery failed')
      })
      .finally(() => this.securityTasks.delete(operation))
    this.securityTasks.add(operation)
  }

  reminder(to: string, path: string, deliveryId: string): Promise<string> {
    return this.send(
      'reminder',
      to,
      this.env.email.webOrigin + path,
      'reminder/' + deliveryId,
      this.unsubscribe.url('reminder', deliveryId),
    )
  }

  private unsubscribeHeaders(url: string): Record<string, string> {
    return {
      'List-Unsubscribe': '<' + url + '>',
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    }
  }

  async planner(
    to: string,
    subject: string,
    lines: readonly string[],
    path: string,
    deliveryId: string,
  ): Promise<string> {
    const url = new URL(this.env.email.webOrigin + path).toString()
    const settings = this.env.email.webOrigin + '/settings/notifications'
    const unsubscribe = this.unsubscribe.url('assistance', deliveryId)
    const html = await render(
      element(
        'html',
        { lang: 'en' },
        element(
          'body',
          { style: { margin: '32px', fontFamily: 'Georgia, serif', color: '#352c25' } },
          element(
            'main',
            { style: { background: '#faf1e4', padding: '24px', borderRadius: '16px' } },
            element('h1', null, subject),
            element(
              'ul',
              null,
              lines.map((line) => element('li', { key: line }, line)),
            ),
            element('p', null, element('a', { href: url }, 'Open Dayfold')),
            element(
              'p',
              null,
              element('a', { href: settings }, 'Manage planner email'),
              ' · ',
              element('a', { href: unsubscribe }, 'Unsubscribe'),
            ),
          ),
        ),
      ),
    )
    return this.transport.send({
      to,
      subject,
      html,
      text: [
        ...lines,
        'Open Dayfold: ' + url,
        'Manage planner email: ' + settings,
        'Unsubscribe: ' + unsubscribe,
      ].join('\n\n'),
      key: 'assistance/' + deliveryId,
      headers: this.unsubscribeHeaders(unsubscribe),
    })
  }

  async beforeApplicationShutdown(): Promise<void> {
    let drainTimeout: ReturnType<typeof setTimeout> | undefined
    try {
      await Promise.race([
        Promise.allSettled(this.securityTasks),
        new Promise<void>((resolve) => {
          drainTimeout = setTimeout(resolve, 5000)
        }),
      ])
    } finally {
      clearTimeout(drainTimeout)
    }
  }
}
