CREATE TYPE "YieldType" AS ENUM ('CDI', 'CDB', 'LCI', 'LCA', 'POUPANCA', 'FIXED', 'OTHER');

CREATE TABLE "SavingsBox" (
    "id"        TEXT NOT NULL,
    "userId"    TEXT NOT NULL,
    "name"      TEXT NOT NULL,
    "provider"  TEXT,
    "yieldType" "YieldType" NOT NULL DEFAULT 'CDI',
    "yieldRate" DECIMAL(5,2) NOT NULL DEFAULT 100,
    "color"     TEXT,
    "icon"      TEXT,
    "isActive"  BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavingsBox_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "SavingsBox" ADD CONSTRAINT "SavingsBox_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "SavingsBox_userId_idx" ON "SavingsBox"("userId");
CREATE INDEX "SavingsBox_userId_isActive_idx" ON "SavingsBox"("userId", "isActive");

ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "savingsBoxId" TEXT;

ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_savingsBoxId_fkey"
    FOREIGN KEY ("savingsBoxId") REFERENCES "SavingsBox"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Transaction_savingsBoxId_idx" ON "Transaction"("savingsBoxId");
