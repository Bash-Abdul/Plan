-- AlterEnum
ALTER TYPE "ReminderSource" ADD VALUE 'workout';

-- CreateTable
CREATE TABLE "WorkoutPlan" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "category" VARCHAR(60),
    "date" VARCHAR(10) NOT NULL,
    "time" VARCHAR(5),
    "duration" INTEGER NOT NULL,
    "note" VARCHAR(500),

    CONSTRAINT "WorkoutPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkoutLog" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "planId" UUID,
    "title" VARCHAR(120) NOT NULL,
    "category" VARCHAR(60),
    "date" VARCHAR(10) NOT NULL,
    "time" VARCHAR(5),
    "duration" INTEGER NOT NULL,
    "note" VARCHAR(500),

    CONSTRAINT "WorkoutLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkoutGoal" (
    "userId" TEXT NOT NULL,
    "effectiveOn" VARCHAR(10) NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "WorkoutGoal_pkey" PRIMARY KEY ("userId","effectiveOn")
);

-- CreateTable
CREATE TABLE "FitnessMeasurement" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "date" VARCHAR(10) NOT NULL,
    "amount" VARCHAR(24) NOT NULL,
    "unit" VARCHAR(30) NOT NULL,

    CONSTRAINT "FitnessMeasurement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WorkoutPlan_userId_date_id_idx" ON "WorkoutPlan"("userId", "date", "id");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutLog_planId_key" ON "WorkoutLog"("planId");

-- CreateIndex
CREATE INDEX "WorkoutLog_userId_date_id_idx" ON "WorkoutLog"("userId", "date", "id");

-- CreateIndex
CREATE INDEX "FitnessMeasurement_userId_date_id_idx" ON "FitnessMeasurement"("userId", "date", "id");

-- AddForeignKey
ALTER TABLE "WorkoutPlan" ADD CONSTRAINT "WorkoutPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutLog" ADD CONSTRAINT "WorkoutLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutLog" ADD CONSTRAINT "WorkoutLog_planId_fkey" FOREIGN KEY ("planId") REFERENCES "WorkoutPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutGoal" ADD CONSTRAINT "WorkoutGoal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FitnessMeasurement" ADD CONSTRAINT "FitnessMeasurement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
