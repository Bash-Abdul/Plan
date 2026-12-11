-- CreateEnum
CREATE TYPE "ReminderSource" AS ENUM ('task', 'event', 'rule');

-- CreateEnum
CREATE TYPE "ReminderRunState" AS ENUM ('pending', 'handled', 'cancelled');

-- CreateEnum
CREATE TYPE "EmailDeliveryState" AS ENUM ('pending', 'accepted', 'delayed', 'delivered', 'bounced', 'failed', 'cancelled');

-- AlterTable
ALTER TABLE "WorkspaceModule" ADD COLUMN     "visibilityChangedAt" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "TaskSubtaskOccurrence" (
    "subtaskId" UUID NOT NULL,
    "date" VARCHAR(10) NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskSubtaskOccurrence_pkey" PRIMARY KEY ("subtaskId","date")
);

-- CreateTable
CREATE TABLE "NotificationPreference" (
    "userId" TEXT NOT NULL,
    "inApp" BOOLEAN NOT NULL DEFAULT true,
    "email" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Reminder" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "source" "ReminderSource" NOT NULL,
    "sourceId" UUID NOT NULL,
    "offsetMinutes" INTEGER,
    "explicitAt" TIMESTAMPTZ(3),
    "occurrenceDate" VARCHAR(10),
    "inApp" BOOLEAN NOT NULL,
    "email" BOOLEAN NOT NULL,
    "retired" BOOLEAN NOT NULL DEFAULT false,
    "scanAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Reminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReminderDelivery" (
    "id" UUID NOT NULL,
    "reminderId" UUID NOT NULL,
    "occurrenceDate" VARCHAR(10) NOT NULL,
    "dueAt" TIMESTAMPTZ(3) NOT NULL,
    "state" "ReminderRunState" NOT NULL DEFAULT 'pending',

    CONSTRAINT "ReminderDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "deliveryId" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "source" "ReminderSource" NOT NULL,
    "sourceId" UUID NOT NULL,
    "occurrenceDate" VARCHAR(10) NOT NULL,
    "moduleId" "ModuleId" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMPTZ(3),

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailDelivery" (
    "id" UUID NOT NULL,
    "deliveryId" UUID NOT NULL,
    "state" "EmailDeliveryState" NOT NULL DEFAULT 'pending',
    "providerId" TEXT,
    "eventAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailWebhookEvent" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "state" "EmailDeliveryState" NOT NULL,
    "eventAt" TIMESTAMPTZ(3) NOT NULL,
    "acceptedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailWebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Reminder_userId_source_sourceId_idx" ON "Reminder"("userId", "source", "sourceId");

-- CreateIndex
CREATE INDEX "Reminder_retired_scanAt_id_idx" ON "Reminder"("retired", "scanAt", "id");

-- CreateIndex
CREATE INDEX "ReminderDelivery_reminderId_state_idx" ON "ReminderDelivery"("reminderId", "state");

-- CreateIndex
CREATE UNIQUE INDEX "ReminderDelivery_reminderId_dueAt_occurrenceDate_key" ON "ReminderDelivery"("reminderId", "dueAt", "occurrenceDate");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_deliveryId_key" ON "Notification"("deliveryId");

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_id_idx" ON "Notification"("userId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");

-- CreateIndex
CREATE UNIQUE INDEX "EmailDelivery_deliveryId_key" ON "EmailDelivery"("deliveryId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailDelivery_providerId_key" ON "EmailDelivery"("providerId");

-- CreateIndex
CREATE INDEX "EmailWebhookEvent_providerId_eventAt_idx" ON "EmailWebhookEvent"("providerId", "eventAt");

-- AddForeignKey
ALTER TABLE "TaskSubtaskOccurrence" ADD CONSTRAINT "TaskSubtaskOccurrence_subtaskId_fkey" FOREIGN KEY ("subtaskId") REFERENCES "TaskSubtask"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reminder" ADD CONSTRAINT "Reminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReminderDelivery" ADD CONSTRAINT "ReminderDelivery_reminderId_fkey" FOREIGN KEY ("reminderId") REFERENCES "Reminder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "ReminderDelivery"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailDelivery" ADD CONSTRAINT "EmailDelivery_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "ReminderDelivery"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Reminder" ADD CONSTRAINT "Reminder_timing_check"
  CHECK (("offsetMinutes" IS NOT NULL AND "offsetMinutes" BETWEEN 0 AND 10080 AND "explicitAt" IS NULL)
      OR ("offsetMinutes" IS NULL AND "explicitAt" IS NOT NULL));
ALTER TABLE "Reminder" ADD CONSTRAINT "Reminder_channels_check" CHECK ("inApp" OR "email");
