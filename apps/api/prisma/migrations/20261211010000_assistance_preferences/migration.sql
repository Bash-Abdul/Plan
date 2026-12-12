CREATE TABLE "AssistancePreference" (
  "userId" TEXT PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "level" VARCHAR(12) NOT NULL DEFAULT 'balanced' CHECK ("level" IN ('essential','balanced','detailed')),
  "frequency" VARCHAR(12) NOT NULL DEFAULT 'as-needed' CHECK ("frequency" IN ('as-needed','daily','weekly')),
  "domains" TEXT[] NOT NULL DEFAULT ARRAY['tasks','calendar','groceries','self-care','fitness','notebook','money','rules'],
  "morningAt" VARCHAR(5),
  "eveningAt" VARCHAR(5),
  "weeklyDay" INTEGER NOT NULL DEFAULT 0 CHECK ("weeklyDay" BETWEEN 0 AND 6),
  "weeklyAt" VARCHAR(5),
  "monthly" BOOLEAN NOT NULL DEFAULT true,
  "quietStart" VARCHAR(5),
  "quietEnd" VARCHAR(5),
  "inApp" BOOLEAN NOT NULL DEFAULT true,
  "email" BOOLEAN NOT NULL DEFAULT false,
  "push" BOOLEAN NOT NULL DEFAULT false,
  "scanAt" TIMESTAMPTZ(3),
  CONSTRAINT "AssistancePreference_quiet_pair" CHECK (
    ("quietStart" IS NULL AND "quietEnd" IS NULL) OR
    ("quietStart" IS NOT NULL AND "quietEnd" IS NOT NULL AND "quietStart" <> "quietEnd")
  )
);
CREATE INDEX "AssistancePreference_scanAt_userId_idx" ON "AssistancePreference"("scanAt", "userId");
