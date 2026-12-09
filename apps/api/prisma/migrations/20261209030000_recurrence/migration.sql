-- CreateEnum
CREATE TYPE "RepeatFrequency" AS ENUM ('once', 'daily', 'weekly', 'monthly');

-- CreateEnum
CREATE TYPE "OccurrenceStatus" AS ENUM ('completed', 'skipped');

-- CreateEnum
CREATE TYPE "RuleKind" AS ENUM ('commitment', 'habit', 'routine');

-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "retired" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "seriesId" UUID;

-- AlterTable
ALTER TABLE "CalendarEvent" ADD COLUMN     "retired" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "seriesId" UUID;

-- CreateTable
CREATE TABLE "PlannerSeries" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "PlannerSeries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SeriesVersion" (
    "seriesId" UUID NOT NULL,
    "effectiveOn" VARCHAR(10) NOT NULL,
    "endsBefore" VARCHAR(10),
    "startDate" VARCHAR(10) NOT NULL,
    "until" VARCHAR(10),
    "frequency" "RepeatFrequency" NOT NULL,
    "weekdays" INTEGER[],
    "time" VARCHAR(5),
    "timezone" VARCHAR(100),
    "durationMins" INTEGER,
    "allDayDays" INTEGER,
    "deadlineOffset" INTEGER,

    CONSTRAINT "SeriesVersion_pkey" PRIMARY KEY ("seriesId","effectiveOn")
);

-- CreateTable
CREATE TABLE "SeriesState" (
    "seriesId" UUID NOT NULL,
    "date" VARCHAR(10) NOT NULL,
    "status" "OccurrenceStatus" NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeriesState_pkey" PRIMARY KEY ("seriesId","date")
);

-- CreateTable
CREATE TABLE "Rule" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "seriesId" UUID,
    "kind" "RuleKind" NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "category" VARCHAR(60),
    "retired" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Rule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoutineStep" (
    "id" UUID NOT NULL,
    "ruleId" UUID NOT NULL,
    "label" VARCHAR(120) NOT NULL,
    "position" INTEGER NOT NULL,
    "createdOn" VARCHAR(10) NOT NULL,
    "retiredOn" VARCHAR(10),

    CONSTRAINT "RoutineStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoutineStepCompletion" (
    "stepId" UUID NOT NULL,
    "date" VARCHAR(10) NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoutineStepCompletion_pkey" PRIMARY KEY ("stepId","date")
);

-- CreateIndex
CREATE INDEX "PlannerSeries_userId_idx" ON "PlannerSeries"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Rule_seriesId_key" ON "Rule"("seriesId");

-- CreateIndex
CREATE INDEX "Rule_userId_kind_retired_id_idx" ON "Rule"("userId", "kind", "retired", "id");

-- CreateIndex
CREATE INDEX "RoutineStep_ruleId_position_id_idx" ON "RoutineStep"("ruleId", "position", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Task_seriesId_key" ON "Task"("seriesId");

-- CreateIndex
CREATE UNIQUE INDEX "CalendarEvent_seriesId_key" ON "CalendarEvent"("seriesId");

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "PlannerSeries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "PlannerSeries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlannerSeries" ADD CONSTRAINT "PlannerSeries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeriesVersion" ADD CONSTRAINT "SeriesVersion_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "PlannerSeries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeriesState" ADD CONSTRAINT "SeriesState_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "PlannerSeries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rule" ADD CONSTRAINT "Rule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rule" ADD CONSTRAINT "Rule_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "PlannerSeries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutineStep" ADD CONSTRAINT "RoutineStep_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "Rule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutineStepCompletion" ADD CONSTRAINT "RoutineStepCompletion_stepId_fkey" FOREIGN KEY ("stepId") REFERENCES "RoutineStep"("id") ON DELETE CASCADE ON UPDATE CASCADE;
