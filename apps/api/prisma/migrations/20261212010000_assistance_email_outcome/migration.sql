ALTER TABLE "AssistanceDispatch"
  ADD COLUMN "emailProviderId" TEXT,
  ADD COLUMN "emailState" "EmailDeliveryState",
  ADD COLUMN "emailEventAt" TIMESTAMPTZ(3);
CREATE UNIQUE INDEX "AssistanceDispatch_emailProviderId_key" ON "AssistanceDispatch"("emailProviderId");
