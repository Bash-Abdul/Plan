CREATE TABLE "PushDevice" (
  "id" VARCHAR(64) NOT NULL,
  "userId" TEXT NOT NULL,
  "endpoint" TEXT NOT NULL,
  "auth" VARCHAR(22) NOT NULL,
  "p256dh" VARCHAR(87) NOT NULL,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "PushDevice_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PushDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "PushDevice_userId_expiresAt_idx" ON "PushDevice"("userId", "expiresAt");

CREATE TABLE "PushReceipt" (
  "dispatchId" UUID NOT NULL,
  "deviceId" VARCHAR(64) NOT NULL,
  CONSTRAINT "PushReceipt_pkey" PRIMARY KEY ("dispatchId", "deviceId"),
  CONSTRAINT "PushReceipt_dispatchId_fkey" FOREIGN KEY ("dispatchId") REFERENCES "AssistanceDispatch"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "PushReceipt_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "PushDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "PushReceipt_deviceId_idx" ON "PushReceipt"("deviceId");
