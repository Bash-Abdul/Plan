import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'
import type { RuleFields, RuleKind, RuleRecord, Step } from './routines.types.js'

const ruleFields = {
  id: true,
  title: true,
  kind: true,
  category: true,
  description: true,
  retired: true,
  seriesId: true,
} as const

@Injectable()
export class RoutinesRepository {
  constructor(private readonly db: Database) {}

  atomically<T>(operation: () => Promise<T>): Promise<T> {
    return this.db.transaction(operation)
  }

  list(userId: string, kinds: RuleKind[]): Promise<RuleRecord[]> {
    return this.db.persistence.rule.findMany({
      where: { userId, kind: { in: kinds }, retired: false },
      select: ruleFields,
      orderBy: [{ title: 'asc' }, { id: 'asc' }],
      take: 301,
    })
  }

  scheduled(
    userId: string,
    kinds: RuleKind[],
    from: string,
    to: string,
    id?: string,
  ): Promise<RuleRecord[]> {
    return this.db.persistence.rule.findMany({
      where: {
        userId,
        id,
        kind: { in: kinds },
        series: {
          versions: {
            some: {
              effectiveOn: { lt: to },
              startDate: { lt: to },
              AND: [
                { OR: [{ endsBefore: null }, { endsBefore: { gt: from } }] },
                { OR: [{ until: null }, { until: { gte: from } }] },
              ],
            },
          },
        },
      },
      select: ruleFields,
      orderBy: { id: 'asc' },
      take: 301,
    })
  }

  find(userId: string, id: string): Promise<RuleRecord | null> {
    return this.db.persistence.rule.findUnique({ where: { userId, id }, select: ruleFields })
  }

  async lock(userId: string, id: string): Promise<boolean> {
    const rows = await this.db.persistence.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Rule" WHERE id = ${id}::uuid AND "userId" = ${userId} FOR UPDATE
    `
    return rows.length > 0
  }

  create(userId: string, fields: RuleFields, seriesId: string | null): Promise<RuleRecord> {
    return this.db.persistence.rule.create({
      data: { userId, ...fields, seriesId },
      select: ruleFields,
    })
  }

  update(
    userId: string,
    id: string,
    fields: Partial<RuleFields> & { retired?: boolean; seriesId?: string | null },
  ): Promise<RuleRecord> {
    return this.db.persistence.rule.update({
      where: { id, userId },
      data: fields,
      select: ruleFields,
    })
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.db.persistence.rule.delete({ where: { id, userId } })
  }

  activeSteps(ruleId: string): Promise<Step[]> {
    return this.db.persistence.routineStep.findMany({
      where: { ruleId, retiredOn: null },
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
    })
  }

  stepOnDate(ruleId: string, id: string, date: string): Promise<Step | null> {
    return this.db.persistence.routineStep.findUnique({
      where: {
        id,
        ruleId,
        createdOn: { lte: date },
        OR: [{ retiredOn: null }, { retiredOn: { gt: date } }],
      },
    })
  }

  stepHistory(
    ruleIds: string[],
    from: string,
    to: string,
  ): Promise<
    (Step & {
      ruleId: string
      completions: { date: string }[]
    })[]
  > {
    return this.db.persistence.routineStep.findMany({
      where: {
        ruleId: { in: ruleIds },
        createdOn: { lt: to },
        OR: [{ retiredOn: null }, { retiredOn: { gt: from } }],
      },
      include: { completions: { where: { date: { gte: from, lt: to } }, select: { date: true } } },
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
    })
  }

  async addStep(
    ruleId: string,
    label: string,
    note: string | null,
    position: number,
    createdOn: string,
  ): Promise<void> {
    await this.db.persistence.routineStep.create({
      data: { ruleId, label, note, position, createdOn },
    })
  }

  async changeStep(
    ruleId: string,
    id: string,
    change: Partial<Pick<Step, 'label' | 'note' | 'position' | 'retiredOn'>>,
  ): Promise<void> {
    await this.db.persistence.routineStep.update({ where: { ruleId, id }, data: change })
  }

  async setCompletion(stepId: string, date: string, completed: boolean): Promise<void> {
    const client = this.db.persistence.routineStepCompletion
    if (completed)
      await client.createMany({
        data: { stepId, date, completedAt: new Date() },
        skipDuplicates: true,
      })
    else await client.deleteMany({ where: { stepId, date } })
  }
}
