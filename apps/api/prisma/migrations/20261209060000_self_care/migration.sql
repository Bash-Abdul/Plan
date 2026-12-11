-- AlterEnum
ALTER TYPE "RuleKind" ADD VALUE 'activity';

-- CreateTable
CREATE TABLE "CareCheckIn" (
    "userId" TEXT NOT NULL,
    "date" VARCHAR(10) NOT NULL,
    "mood" INTEGER,
    "energy" INTEGER,
    "water" INTEGER,

    CONSTRAINT "CareCheckIn_pkey" PRIMARY KEY ("userId","date")
);

-- AddForeignKey
ALTER TABLE "CareCheckIn" ADD CONSTRAINT "CareCheckIn_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CareCheckIn" ADD CONSTRAINT "CareCheckIn_scale_check"
  CHECK ("mood" BETWEEN 1 AND 5 AND "energy" BETWEEN 1 AND 5 AND "water" BETWEEN 0 AND 30);
