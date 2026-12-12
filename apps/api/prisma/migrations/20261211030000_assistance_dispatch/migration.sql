ALTER TABLE "Notification" ADD COLUMN "lines" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TABLE "AssistanceDispatch" (
  "id" UUID NOT NULL,
  "userId" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "channel" VARCHAR(5) NOT NULL,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "finishedAt" TIMESTAMPTZ(3),
  CONSTRAINT "AssistanceDispatch_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AssistanceDispatch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "AssistanceDispatch_channel_check" CHECK ("channel" IN ('email', 'push'))
);
CREATE UNIQUE INDEX "AssistanceDispatch_userId_key_channel_key" ON "AssistanceDispatch"("userId", "key", "channel");
CREATE INDEX "AssistanceDispatch_expiresAt_idx" ON "AssistanceDispatch"("expiresAt");
