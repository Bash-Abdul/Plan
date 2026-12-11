-- CreateTable
CREATE TABLE "GroceryList" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GroceryList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GroceryItem" (
    "id" UUID NOT NULL,
    "listId" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "category" VARCHAR(60),
    "quantity" VARCHAR(24),
    "unit" VARCHAR(30),
    "purchased" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,

    CONSTRAINT "GroceryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MealPlan" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "slot" VARCHAR(50) NOT NULL,
    "date" VARCHAR(10),

    CONSTRAINT "MealPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GroceryList_userId_createdAt_id_idx" ON "GroceryList"("userId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "GroceryItem_listId_position_id_idx" ON "GroceryItem"("listId", "position", "id");

-- CreateIndex
CREATE INDEX "MealPlan_userId_date_id_idx" ON "MealPlan"("userId", "date", "id");

-- CreateIndex
CREATE UNIQUE INDEX "MealPlan_userId_date_slot_title_key" ON "MealPlan"("userId", "date", "slot", "title");

-- AddForeignKey
ALTER TABLE "GroceryList" ADD CONSTRAINT "GroceryList_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GroceryItem" ADD CONSTRAINT "GroceryItem_listId_fkey" FOREIGN KEY ("listId") REFERENCES "GroceryList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MealPlan" ADD CONSTRAINT "MealPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
