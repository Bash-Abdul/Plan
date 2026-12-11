-- CreateEnum
CREATE TYPE "MoneyKind" AS ENUM ('income', 'expense', 'bill');

-- CreateTable
CREATE TABLE "MoneyEntry" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "MoneyKind" NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "category" VARCHAR(60),
    "date" VARCHAR(10) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "seriesId" UUID,
    "retired" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "MoneyEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillPayment" (
    "entryId" UUID NOT NULL,
    "date" VARCHAR(10) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "category" VARCHAR(60),
    "currency" CHAR(3) NOT NULL,
    "amountMinor" BIGINT NOT NULL,

    CONSTRAINT "BillPayment_pkey" PRIMARY KEY ("entryId","date")
);

-- CreateTable
CREATE TABLE "MoneyBudget" (
    "userId" TEXT NOT NULL,
    "month" CHAR(7) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "amountMinor" BIGINT NOT NULL,

    CONSTRAINT "MoneyBudget_pkey" PRIMARY KEY ("userId","month","currency")
);

-- CreateIndex
CREATE UNIQUE INDEX "MoneyEntry_seriesId_key" ON "MoneyEntry"("seriesId");

-- CreateIndex
CREATE INDEX "MoneyEntry_userId_kind_date_id_idx" ON "MoneyEntry"("userId", "kind", "date", "id");

-- AddForeignKey
ALTER TABLE "MoneyEntry" ADD CONSTRAINT "MoneyEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MoneyEntry" ADD CONSTRAINT "MoneyEntry_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "PlannerSeries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillPayment" ADD CONSTRAINT "BillPayment_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "MoneyEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MoneyBudget" ADD CONSTRAINT "MoneyBudget_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MoneyEntry" ADD CONSTRAINT "MoneyEntry_positive_amount" CHECK ("amountMinor" > 0);
ALTER TABLE "BillPayment" ADD CONSTRAINT "BillPayment_positive_amount" CHECK ("amountMinor" > 0);
ALTER TABLE "MoneyBudget" ADD CONSTRAINT "MoneyBudget_nonnegative_amount" CHECK ("amountMinor" >= 0);
