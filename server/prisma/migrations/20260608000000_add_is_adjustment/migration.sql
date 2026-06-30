ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "isAdjustment" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "Transaction_isAdjustment_idx" ON "Transaction"("isAdjustment") WHERE "isAdjustment" = true;
