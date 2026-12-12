ALTER TABLE "Notification" ALTER COLUMN "deliveryId" DROP NOT NULL,
  ALTER COLUMN "source" DROP NOT NULL, ALTER COLUMN "sourceId" DROP NOT NULL,
  ALTER COLUMN "moduleId" DROP NOT NULL,
  ADD COLUMN "automaticKey" TEXT, ADD COLUMN "target" TEXT;
CREATE UNIQUE INDEX "Notification_userId_automaticKey_key" ON "Notification"("userId", "automaticKey");
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_has_origin" CHECK (
  ("deliveryId" IS NOT NULL AND "source" IS NOT NULL AND "sourceId" IS NOT NULL AND "moduleId" IS NOT NULL AND "automaticKey" IS NULL)
  OR ("deliveryId" IS NULL AND "source" IS NULL AND "automaticKey" IS NOT NULL)
);
