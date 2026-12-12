import { Injectable } from '@nestjs/common'
import { JobQueue } from '../jobs/job-queue.js'
import type { ModuleIdentifier } from '../users/workspace.types.js'
import { AssistanceWakeupRepository } from './assistance-wakeup.repository.js'

@Injectable()
export class AssistanceWakeupService {
  constructor(
    private readonly repository: AssistanceWakeupRepository,
    private readonly jobs: JobQueue,
  ) {}

  async changed(userId: string, domain: ModuleIdentifier): Promise<void> {
    if (!(await this.repository.enabledFor(userId, domain))) return
    await this.jobs.send(
      'assistance-evaluate',
      { userId },
      {
        singletonKey: 'mutation:' + userId,
        singletonSeconds: 15,
        singletonNextSlot: true,
      },
    )
  }

  async at(userId: string, due: Date): Promise<void> {
    await this.jobs.send(
      'assistance-evaluate',
      { userId },
      {
        startAfter: due,
        singletonKey: 'eligible:' + userId + ':' + Math.floor(due.getTime() / 60_000),
        singletonSeconds: 60,
      },
    )
  }
}
