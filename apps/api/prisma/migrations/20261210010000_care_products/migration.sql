-- CreateTable
CREATE TABLE "CareProduct" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "CareProduct_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CareProduct_userId_name_id_idx" ON "CareProduct"("userId", "name", "id");

-- AddForeignKey
ALTER TABLE "CareProduct" ADD CONSTRAINT "CareProduct_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CareProduct" ADD CONSTRAINT "CareProduct_stock_range" CHECK ("stock" BETWEEN 0 AND 9999);
