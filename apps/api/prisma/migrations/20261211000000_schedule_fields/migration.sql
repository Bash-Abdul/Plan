ALTER TABLE "GroceryList" ADD COLUMN "scheduledDate" VARCHAR(10);
CREATE INDEX "GroceryList_userId_scheduledDate_id_idx" ON "GroceryList"("userId", "scheduledDate", "id");

ALTER TABLE "NotebookPage" ADD COLUMN "reviewDate" VARCHAR(10), ADD COLUMN "reviewedAt" TIMESTAMPTZ(3);
CREATE INDEX "NotebookPage_notebookId_reviewDate_id_idx" ON "NotebookPage"("notebookId", "reviewDate", "id");

ALTER TABLE "MoneyEntry" ADD COLUMN "automaticPayment" BOOLEAN NOT NULL DEFAULT false;
