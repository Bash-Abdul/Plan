import { randomUUID } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import type { Logger } from 'pino'
import { ENV } from '../config/environment.js'
import type { Environment } from '../config/environment.js'
import { failureDiagnostics } from '../http/failure-diagnostics.js'
import { API_LOGGER } from '../http/request-logging.js'
import { EmailUnsubscribeService } from './email-unsubscribe.service.js'
import { EmailTransport } from './email-transport.js'
import { renderEmail } from './email-template.js'

const unrequestedLinkNote = 'If you didn’t request this, you can safely ignore this email.'

const copy = {
  verify: {
    section: 'Account security',
    subject: 'Verify your Dayfold email',
    title: 'Confirm your email address',
    preview: 'Confirm this address for your Dayfold account.',
    text: 'Confirm this address to use it for Dayfold reminders. Your verification link is valid for one hour.',
    button: 'Confirm email address',
    note: unrequestedLinkNote,
  },
  reset: {
    section: 'Account security',
    subject: 'Reset your Dayfold password',
    title: 'Choose a new password',
    preview: 'Your password reset link is valid for 30 minutes.',
    text: 'Use the link below to reset your Dayfold password. It expires in 30 minutes.',
    button: 'Choose a new password',
    note: unrequestedLinkNote,
  },
  passwordChanged: {
    section: 'Account security',
    subject: 'Your Dayfold password changed',
    title: 'Your password has changed',
    preview: 'Your previous Dayfold sessions have been signed out.',
    text: 'Your password was reset and your previous sessions were signed out.',
    button: 'Review account security',
    note: 'If you didn’t make this change, reset your Dayfold password and secure your email account.',
  },
  reminder: {
    section: 'Planner reminder',
    subject: 'A planner reminder from Dayfold',
    title: 'A reminder from your planner',
    preview: 'A reminder you set is due.',
    text: 'A reminder you set is due. Open Dayfold to see the activity and its details.',
    button: 'View reminder in Dayfold',
    note: undefined,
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
    const { section, subject, title, preview, text, button, note } = copy[kind]
    const html = await renderEmail({
      section,
      title,
      preview,
      accent: kind === 'reminder' ? 'planner' : 'account',
      text,
      action: { label: button, url },
      note,
      footerLinks: unsubscribe ? [{ label: 'Unsubscribe', url: unsubscribe }] : undefined,
    })
    return this.transport.send({
      to,
      subject,
      html,
      key,
      headers: unsubscribe ? this.unsubscribeHeaders(unsubscribe) : undefined,
      text: [
        text,
        ...(note ? [note] : []),
        url,
        ...(unsubscribe ? ['Unsubscribe: ' + unsubscribe] : []),
      ].join('\n\n'),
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
    const html = await renderEmail({
      section: 'Your planner',
      title: subject,
      preview: 'Open Dayfold to see your plan and review what’s coming up.',
      accent: 'planner',
      lines,
      action: { label: 'Open Dayfold', url },
      footerLinks: [
        { label: 'Manage planner email', url: settings },
        { label: 'Unsubscribe', url: unsubscribe },
      ],
    })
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
