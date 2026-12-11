-- AlterTable
ALTER TABLE "RoutineStep" ADD COLUMN     "note" VARCHAR(500);

-- AlterTable
ALTER TABLE "MoneyEntry" ADD COLUMN     "source" VARCHAR(120);

-- AlterTable
ALTER TABLE "BillPayment" ADD COLUMN     "source" VARCHAR(120);
