ALTER TABLE "AssistancePreference"
  ADD COLUMN "emailBriefings" BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN "emailDeadlines" BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN "emailPayments" BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN "checkInAt" VARCHAR(5) DEFAULT '19:00',
  ADD COLUMN "stockThreshold" INTEGER DEFAULT 1,
  ADD CONSTRAINT "AssistancePreference_stockThreshold_check" CHECK ("stockThreshold" BETWEEN 0 AND 100);
