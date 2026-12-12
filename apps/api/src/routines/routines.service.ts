import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { localDate, requireRange, requiredText, shiftDate } from '../planner/dates.js'
import { planSeries, repeatRule } from '../recurrence/recurrence.js'
import { SeriesService } from '../recurrence/series.service.js'
import type { OccurrenceState, SeriesPlan } from '../recurrence/recurrence.types.js'
import { UsersService } from '../users/users.service.js'
import type { RulesRange, StepDraft, WriteRule } from './routines.dto.js'
import { RoutinesRepository } from './routines.repository.js'
import type {
  Rule,
  RuleFields,
  RuleKind,
  RuleOccurrence,
  RuleRecord,
  Step,
} from './routines.types.js'

function fields(input: WriteRule): RuleFields {
  return {
    title: requiredText(input.title),
    kind: input.kind,
    description: input.description?.trim() || null,
    category: input.category?.trim() || null,
  }
}

function schedule(input: WriteRule): SeriesPlan | null {
  if (input.kind === 'commitment' && !input.startDate) {
    if (input.repeat || input.time || input.steps?.length)
      throw new BadRequestException('Choose a start date for this commitment')
    return null
  }
  if (!input.startDate) throw new BadRequestException('Choose a start date')
  if (input.kind !== 'routine' && input.steps?.length)
    throw new BadRequestException('Use a routine for a checklist')
  return planSeries(
    input.startDate,
    input.repeat ?? { frequency: input.kind === 'commitment' ? 'once' : 'daily' },
    { time: input.time },
  )
}

function stepIsActive(step: Step, date: string): boolean {
  return step.createdOn <= date && (!step.retiredOn || step.retiredOn > date)
}

@Injectable()
export class RoutinesService {
  constructor(
    private readonly repository: RoutinesRepository,
    private readonly series: SeriesService,
    private readonly users: UsersService,
  ) {}

  async list(
    userId: string,
    query: RulesRange,
  ): Promise<{
    rules: RuleRecord[]
    occurrences: RuleOccurrence[]
    truncated: boolean
  }> {
    const kinds: RuleKind[] =
      query.section === 'rules' ? ['commitment', 'habit'] : ['routine', 'activity']
    requireRange(query.from, query.to)
    const [rules, schedule] = await Promise.all([
      this.repository.list(userId, kinds),
      this.occurrences(userId, kinds, query.from, query.to),
    ])
    return {
      rules: rules.slice(0, 300),
      occurrences: schedule.items,
      truncated: schedule.truncated || rules.length > 300,
    }
  }

  async occurrences(
    userId: string,
    kinds: RuleKind[],
    from: string,
    to: string,
    ruleId?: string,
  ): Promise<{ items: RuleOccurrence[]; truncated: boolean }> {
    requireRange(from, to)
    if (!kinds.length) return { items: [], truncated: false }
    const records = await this.repository.scheduled(userId, kinds, from, to, ruleId)
    const bySeries = new Map(
      records
        .slice(0, 300)
        .flatMap((record) => (record.seriesId ? [[record.seriesId, record] as const] : [])),
    )
    const [occurrences, steps] = await Promise.all([
      this.series.occurrences([...bySeries.keys()], from, to),
      this.repository.stepHistory(
        records.slice(0, 300).map((record) => record.id),
        from,
        to,
      ),
    ])
    const stepsByRule = new Map<string, (Step & { completedDates: Set<string> })[]>()
    for (const { ruleId, completions, ...step } of steps) {
      const indexed = { ...step, completedDates: new Set(completions.map((entry) => entry.date)) }
      const group = stepsByRule.get(ruleId)
      if (group) group.push(indexed)
      else stepsByRule.set(ruleId, [indexed])
    }
    const items = occurrences
      .flatMap(({ date, seriesId, state, plan }) => {
        const record = bySeries.get(seriesId)
        if (!record) return []
        const visible = (stepsByRule.get(record.id) ?? [])
          .filter((step) => stepIsActive(step, date))
          .map((step) => ({
            id: step.id,
            label: step.label,
            note: step.note,
            completed: step.completedDates.has(date),
          }))
        const complete = visible.length > 0 && visible.every((step) => step.completed)
        const item: RuleOccurrence = {
          id: record.id,
          kind: record.kind,
          title: record.title,
          category: record.category,
          retired: record.retired,
          date,
          time: plan.time,
          state: state === 'skipped' ? state : complete ? 'completed' : state,
          steps: visible,
        }
        return [item]
      })
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          (a.time ?? '99').localeCompare(b.time ?? '99') ||
          a.title.localeCompare(b.title),
      )
    return { items: items.slice(0, 500), truncated: items.length > 500 || records.length > 300 }
  }

  async get(userId: string, id: string): Promise<Rule> {
    const row = await this.repository.find(userId, id)
    if (!row) throw new NotFoundException('Rule or routine not found')
    const [latestPlan, steps] = await Promise.all([
      row.seriesId ? this.series.latestPlan(row.seriesId) : null,
      row.kind === 'routine' ? this.repository.activeSteps(id) : [],
    ])
    const plan =
      row.kind === 'commitment' && latestPlan?.endsBefore && !row.retired ? null : latestPlan
    return {
      ...row,
      startDate: plan?.startDate ?? null,
      time: plan?.time ?? null,
      repeat: repeatRule(plan),
      steps,
    }
  }

  private async lockUserRule(userId: string, id: string): Promise<Rule> {
    if (!(await this.repository.lock(userId, id)))
      throw new NotFoundException('Rule or routine not found')
    return this.get(userId, id)
  }

  private async replaceSteps(
    rule: RuleRecord,
    existing: Step[],
    input: StepDraft[],
    date: string,
  ): Promise<void> {
    if (rule.kind !== 'routine') return
    if (!input.length) throw new BadRequestException('Add at least one step to your routine')
    const selected = new Set<string>()
    for (const [position, entry] of input.entries()) {
      const label = requiredText(entry.label)
      const note = entry.note?.trim() || null
      if (!entry.id) {
        await this.repository.addStep(rule.id, label, note, position, date)
        continue
      }
      const step = existing.find((item) => item.id === entry.id)
      if (!step || selected.has(step.id))
        throw new BadRequestException('Invalid or duplicate routine step')
      selected.add(step.id)
      await this.repository.changeStep(rule.id, step.id, {
        label,
        note: entry.note === undefined ? step.note : note,
        position,
      })
    }
    for (const step of existing) {
      if (!selected.has(step.id)) {
        await this.repository.changeStep(rule.id, step.id, { retiredOn: shiftDate(date, 1) })
      }
    }
  }

  create(userId: string, input: WriteRule): Promise<Rule> {
    const plan = schedule(input)
    return this.repository.atomically(async () => {
      const seriesId = plan ? await this.series.create(userId, plan) : null
      const rule = await this.repository.create(userId, fields(input), seriesId)
      if (plan) await this.replaceSteps(rule, [], input.steps ?? [], plan.startDate)
      return this.get(userId, rule.id)
    })
  }

  async replace(userId: string, id: string, input: WriteRule): Promise<Rule> {
    const plan = schedule(input)
    const { timezone } = await this.users.getPreferences(userId)
    const today = localDate(timezone)
    return this.repository.atomically(async () => {
      const rule = await this.lockUserRule(userId, id)
      if (rule.retired) throw new ConflictException('This series has ended')
      if (rule.kind !== input.kind)
        throw new BadRequestException('The type of an existing record cannot change')
      if (plan && rule.seriesId) {
        await this.series.revise(rule.seriesId, shiftDate(today, 1), plan)
        await this.replaceSteps(rule, rule.steps, input.steps ?? [], today)
      }
      const seriesId =
        plan && !rule.seriesId ? await this.series.create(userId, plan) : rule.seriesId
      if (!plan && rule.startDate && rule.seriesId && input.startDate === null) {
        await this.series.retire(rule.seriesId, today)
      }
      await this.repository.update(userId, id, { ...fields(input), seriesId })
      return this.get(userId, id)
    })
  }

  setOccurrence(userId: string, id: string, date: string, state: OccurrenceState): Promise<void> {
    return this.repository.atomically(async () => {
      const rule = await this.lockUserRule(userId, id)
      if (!rule.seriesId) throw new NotFoundException('Occurrence not found')
      if (rule.kind === 'routine' && state === 'completed')
        throw new BadRequestException('Complete the routine steps individually')
      await this.series.changeState(rule.seriesId, date, state)
    })
  }

  setStep(
    userId: string,
    id: string,
    date: string,
    stepId: string,
    completed: boolean,
  ): Promise<void> {
    return this.repository.atomically(async () => {
      const rule = await this.lockUserRule(userId, id)
      if (rule.kind !== 'routine' || !rule.seriesId)
        throw new NotFoundException('Routine not found')
      const occurrence = await this.series.requireOccurrence(rule.seriesId, date)
      if (occurrence.state === 'skipped')
        throw new ConflictException('Reopen the occurrence before changing its steps')
      const step = await this.repository.stepOnDate(id, stepId, date)
      if (!step) throw new NotFoundException('Step not found for this occurrence')
      await this.repository.setCompletion(stepId, date, completed)
    })
  }

  async remove(userId: string, id: string): Promise<void> {
    const { timezone } = await this.users.getPreferences(userId)
    return this.repository.atomically(async () => {
      const rule = await this.lockUserRule(userId, id)
      if (rule.retired) return
      if (rule.seriesId) {
        await this.series.retire(rule.seriesId, shiftDate(localDate(timezone), 1))
        await this.repository.update(userId, id, { retired: true })
      } else await this.repository.remove(userId, id)
    })
  }
}
