ALTER TABLE "Account" ADD COLUMN IF NOT EXISTS "creditLimit" DECIMAL(15, 2);
ALTER TABLE "Account" ADD COLUMN IF NOT EXISTS "closingDay" INTEGER;
ALTER TABLE "Account" ADD COLUMN IF NOT EXISTS "dueDay" INTEGER;

DO $$ BEGIN
  CREATE TYPE "CreditCardStatementStatus" AS ENUM ('OPEN', 'CLOSED', 'OVERDUE', 'PAID');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "CreditCardStatement" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "cycleStart" TIMESTAMP(3) NOT NULL,
  "closingDate" TIMESTAMP(3) NOT NULL,
  "dueDate" TIMESTAMP(3) NOT NULL,
  "status" "CreditCardStatementStatus" NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CreditCardStatement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CreditCardPayment" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "statementId" TEXT NOT NULL,
  "fromAccountId" TEXT NOT NULL,
  "amount" DECIMAL(15, 2) NOT NULL,
  "paymentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CreditCardPayment_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "creditCardStatementId" TEXT;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "isTransfer" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS "Transaction_isTransfer_idx" ON "Transaction"("isTransfer");
ALTER TABLE "InstallmentPlan" ADD COLUMN IF NOT EXISTS "accountId" TEXT;
ALTER TABLE "InstallmentPlan" ADD COLUMN IF NOT EXISTS "categoryId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "CreditCardStatement_accountId_cycleStart_closingDate_key" ON "CreditCardStatement"("accountId", "cycleStart", "closingDate");
CREATE INDEX IF NOT EXISTS "CreditCardStatement_userId_dueDate_idx" ON "CreditCardStatement"("userId", "dueDate");
CREATE INDEX IF NOT EXISTS "CreditCardStatement_accountId_closingDate_idx" ON "CreditCardStatement"("accountId", "closingDate");
CREATE INDEX IF NOT EXISTS "CreditCardPayment_userId_paymentDate_idx" ON "CreditCardPayment"("userId", "paymentDate");
CREATE INDEX IF NOT EXISTS "CreditCardPayment_statementId_idx" ON "CreditCardPayment"("statementId");
CREATE INDEX IF NOT EXISTS "CreditCardPayment_fromAccountId_idx" ON "CreditCardPayment"("fromAccountId");
CREATE INDEX IF NOT EXISTS "Transaction_creditCardStatementId_idx" ON "Transaction"("creditCardStatementId");
CREATE INDEX IF NOT EXISTS "InstallmentPlan_accountId_idx" ON "InstallmentPlan"("accountId");
CREATE INDEX IF NOT EXISTS "InstallmentPlan_categoryId_idx" ON "InstallmentPlan"("categoryId");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CreditCardStatement_userId_fkey') THEN
    ALTER TABLE "CreditCardStatement" ADD CONSTRAINT "CreditCardStatement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CreditCardStatement_accountId_fkey') THEN
    ALTER TABLE "CreditCardStatement" ADD CONSTRAINT "CreditCardStatement_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CreditCardPayment_userId_fkey') THEN
    ALTER TABLE "CreditCardPayment" ADD CONSTRAINT "CreditCardPayment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CreditCardPayment_statementId_fkey') THEN
    ALTER TABLE "CreditCardPayment" ADD CONSTRAINT "CreditCardPayment_statementId_fkey" FOREIGN KEY ("statementId") REFERENCES "CreditCardStatement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CreditCardPayment_fromAccountId_fkey') THEN
    ALTER TABLE "CreditCardPayment" ADD CONSTRAINT "CreditCardPayment_fromAccountId_fkey" FOREIGN KEY ("fromAccountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Transaction_creditCardStatementId_fkey') THEN
    ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_creditCardStatementId_fkey" FOREIGN KEY ("creditCardStatementId") REFERENCES "CreditCardStatement"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
