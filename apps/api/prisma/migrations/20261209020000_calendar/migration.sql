-- CreateTable
CREATE TABLE "CalendarEvent" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "category" VARCHAR(60),
    "allDay" BOOLEAN NOT NULL,
    "startsOn" VARCHAR(10),
    "endsOn" VARCHAR(10),
    "startsAt" TIMESTAMPTZ(3),
    "endsAt" TIMESTAMPTZ(3),
    "timezone" VARCHAR(100),

    CONSTRAINT "CalendarEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CalendarEvent_userId_startsOn_idx" ON "CalendarEvent"("userId", "startsOn");

-- CreateIndex
CREATE INDEX "CalendarEvent_userId_endsOn_idx" ON "CalendarEvent"("userId", "endsOn");

-- CreateIndex
CREATE INDEX "CalendarEvent_userId_startsAt_idx" ON "CalendarEvent"("userId", "startsAt");

-- CreateIndex
CREATE INDEX "CalendarEvent_userId_endsAt_idx" ON "CalendarEvent"("userId", "endsAt");

-- AddForeignKey
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Keep floating dates and timed instants mutually exclusive.
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_timing_check" CHECK (
  ("allDay" AND "startsOn" IS NOT NULL AND "endsOn" IS NOT NULL AND "endsOn" > "startsOn"
    AND "startsAt" IS NULL AND "endsAt" IS NULL AND "timezone" IS NULL)
  OR
  (NOT "allDay" AND "startsAt" IS NOT NULL AND "endsAt" IS NOT NULL AND "endsAt" > "startsAt"
    AND "startsOn" IS NULL AND "endsOn" IS NULL AND "timezone" IS NOT NULL)
);
