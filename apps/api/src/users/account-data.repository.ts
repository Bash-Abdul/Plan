import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'

export const ACCOUNT_EXPORT_COLLECTION_LIMIT = 1_000
export const ACCOUNT_EXPORT_NOTE_LIMIT = 50

@Injectable()
export class AccountDataRepository {
  constructor(private readonly db: Database) {}

  atomically<T>(operation: () => Promise<T>): Promise<T> {
    return this.db.transaction(operation)
  }

  async snapshot(userId: string): Promise<Record<string, unknown> | null> {
    const db = this.db.persistence
    const owner = { userId }
    const take = ACCOUNT_EXPORT_COLLECTION_LIMIT + 1
    const account = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, emailVerified: true, createdAt: true },
    })
    if (!account) return null
    return {
      account,
      preferences: await db.userPreference.findUnique({ where: owner }),
      workspace: await db.workspaceModule.findMany({ where: owner, take }),
      notificationSettings: await db.notificationPreference.findUnique({ where: owner }),
      assistanceSettings: await db.assistancePreference.findUnique({
        where: owner,
        omit: { scanAt: true },
      }),
      tasks: await db.task.findMany({ where: owner, take }),
      taskCategories: await db.taskCategory.findMany({ where: owner, take }),
      taskSubtasks: await db.taskSubtask.findMany({ where: { task: owner }, take }),
      taskSubtaskCompletions: await db.taskSubtaskOccurrence.findMany({
        where: { subtask: { task: owner } },
        take,
      }),
      events: await db.calendarEvent.findMany({ where: owner, take }),
      rules: await db.rule.findMany({ where: owner, take }),
      recurrence: await db.plannerSeries.findMany({ where: owner, take }),
      recurrenceVersions: await db.seriesVersion.findMany({ where: { series: owner }, take }),
      recurrenceStates: await db.seriesState.findMany({ where: { series: owner }, take }),
      routineSteps: await db.routineStep.findMany({ where: { rule: owner }, take }),
      routineStepCompletions: await db.routineStepCompletion.findMany({
        where: { step: { rule: owner } },
        take,
      }),
      groceries: await db.groceryList.findMany({ where: owner, take }),
      groceryItems: await db.groceryItem.findMany({ where: { list: owner }, take }),
      meals: await db.mealPlan.findMany({ where: owner, take }),
      careCheckIns: await db.careCheckIn.findMany({ where: owner, take }),
      careProducts: await db.careProduct.findMany({ where: owner, take }),
      workoutPlans: await db.workoutPlan.findMany({ where: owner, take }),
      workoutLogs: await db.workoutLog.findMany({ where: owner, take }),
      workoutGoals: await db.workoutGoal.findMany({ where: owner, take }),
      fitnessMeasurements: await db.fitnessMeasurement.findMany({ where: owner, take }),
      notebooks: await db.notebook.findMany({ where: owner, take }),
      notebookPages: await db.notebookPage.findMany({
        where: { notebook: owner },
        take: ACCOUNT_EXPORT_NOTE_LIMIT + 1,
        omit: { searchText: true },
      }),
      moneyEntries: await db.moneyEntry.findMany({ where: owner, take }),
      moneyPayments: await db.billPayment.findMany({ where: { entry: owner }, take }),
      moneyBudgets: await db.moneyBudget.findMany({ where: owner, take }),
      reminders: await db.reminder.findMany({ where: owner, take, omit: { scanAt: true } }),
      notifications: await db.notification.findMany({
        where: owner,
        take,
        omit: { automaticKey: true, deliveryId: true },
      }),
    }
  }

  async remove(userId: string): Promise<void> {
    const db = this.db.persistence
    await db.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`
    // Delivery data only contains an opaque id. Resolve ownership before the cascade.
    await db.$executeRaw`
      WITH owned_reminder_deliveries AS (
        SELECT d.id
        FROM "ReminderDelivery" d JOIN "Reminder" r ON r.id = d."reminderId"
        WHERE r."userId" = ${userId}
      ),
      owned_ids AS (
        SELECT id FROM owned_reminder_deliveries
        UNION ALL SELECT e.id FROM "EmailDelivery" e JOIN owned_reminder_deliveries d ON d.id = e."deliveryId"
        UNION ALL SELECT id FROM "AssistanceDispatch" WHERE "userId" = ${userId}
      )
      DELETE FROM pgboss.job j
      WHERE j.state <> 'active'
      AND (
        (j.name IN ('assistance-evaluate', 'dayfold-failed') AND j.data->>'userId' = ${userId})
        OR (
          j.name IN ('reminder-delivery', 'email-delivery', 'assistance-email', 'assistance-push', 'dayfold-failed')
          AND j.data->>'id' IN (SELECT id::text FROM owned_ids)
        )
      )
    `
    await db.$executeRaw`
      DELETE FROM "EmailWebhookEvent" w
      USING "EmailDelivery" e, "ReminderDelivery" d, "Reminder" r
      WHERE w."providerId" = e."providerId"
        AND e."deliveryId" = d.id AND d."reminderId" = r.id AND r."userId" = ${userId}
    `
    await db.$executeRaw`
      DELETE FROM "EmailWebhookEvent" w USING "AssistanceDispatch" d
      WHERE w."providerId" = d."emailProviderId" AND d."userId" = ${userId}
    `
    await db.verification.deleteMany({
      where: { identifier: { startsWith: 'reset-password:' }, value: userId },
    })
    await db.user.deleteMany({ where: { id: userId } })
  }
}
