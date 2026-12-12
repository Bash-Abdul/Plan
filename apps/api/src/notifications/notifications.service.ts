import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { UsersService } from '../users/users.service.js'
import { NotificationsRepository } from './notifications.repository.js'
import type { Notice, NotificationChannels, NotificationInput } from './notifications.repository.js'

export interface NotificationPage {
  items: (Pick<Notice, 'id' | 'title' | 'createdAt' | 'readAt'> & {
    href?: string
    lines?: string[]
  })[]
  next: string | null
  unread: number
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly repository: NotificationsRepository,
    private readonly users: UsersService,
  ) {}

  create(input: NotificationInput): Promise<void> {
    return this.repository.create(input)
  }

  createAutomatic(input: Parameters<NotificationsRepository['createAutomatic']>[0]): Promise<void> {
    return this.repository.createAutomatic(input)
  }

  preferences(userId: string): Promise<NotificationChannels> {
    return this.repository.preferences(userId)
  }

  writePreferences(userId: string, channels: NotificationChannels): Promise<NotificationChannels> {
    return this.repository.writePreferences(userId, channels)
  }

  async list(userId: string, limit: number, cursor?: string): Promise<NotificationPage> {
    const before = cursor ? await this.repository.cursor(userId, cursor) : null
    if (cursor && !before) throw new BadRequestException('Invalid notification cursor')
    const [notices, unread, workspace] = await Promise.all([
      this.repository.page(userId, limit, before ?? undefined),
      this.repository.unread(userId),
      this.users.getModules(userId),
    ])
    const current = notices.slice(0, limit)
    const sources = await this.repository.availableSources(userId, current)
    return {
      items: current.map(
        ({
          id,
          title,
          readAt,
          createdAt,
          source,
          sourceId,
          moduleId,
          occurrenceDate,
          target,
          lines,
        }) => {
          const visible =
            moduleId === null ||
            workspace.modules.some((item) => item.moduleId === moduleId && item.enabled)
          const category =
            source ??
            (
              {
                tasks: 'task',
                calendar: 'event',
                fitness: 'workout',
                'self-care': 'rule',
                rules: 'rule',
              } as const
            )[
              moduleId === 'tasks' ||
              moduleId === 'calendar' ||
              moduleId === 'fitness' ||
              moduleId === 'self-care' ||
              moduleId === 'rules'
                ? moduleId
                : 'tasks'
            ]
          const sourceType =
            moduleId === 'money' || moduleId === 'notebook' || moduleId === 'groceries'
              ? moduleId
              : category
          const available = sourceId === null || sources.has(sourceType + ':' + sourceId)
          const query = new URLSearchParams({
            ...(sourceId && { record: sourceId }),
            date: occurrenceDate,
          })
          const href =
            visible && available
              ? (target ?? (moduleId ? '/' + moduleId + '?' + query : undefined))
              : undefined
          return {
            id,
            title,
            readAt,
            ...(lines.length ? { lines } : {}),
            createdAt,
            ...(href ? { href } : {}),
          }
        },
      ),
      next: notices.length > limit ? (current.at(-1)?.id ?? null) : null,
      unread,
    }
  }

  async unread(userId: string): Promise<{ unread: number }> {
    return { unread: await this.repository.unread(userId) }
  }

  async markRead(userId: string, id?: string): Promise<void> {
    if (!(await this.repository.markRead(userId, id)))
      throw new NotFoundException('Notification not found')
  }
}
