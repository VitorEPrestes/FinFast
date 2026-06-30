-- CreateEnum
CREATE TYPE "InvestmentType" AS ENUM ('FII', 'ACAO', 'ETF', 'BDR', 'CRIPTO', 'OTHER');
CREATE TYPE "InvestmentOperationType" AS ENUM ('BUY', 'SELL');
CREATE TYPE "FiiSector" AS ENUM ('LOGISTICA', 'SHOPPING', 'LAJES_CORPORATIVAS', 'RESIDENCIAL', 'AGRO', 'PAPEL', 'RECEBIVEL', 'HOTEL', 'FUNDO_DE_FUNDO', 'HIBRIDO', 'OTHER');

-- CreateTable Investment
CREATE TABLE "Investment" (
    "id"           TEXT NOT NULL,
    "userId"       TEXT NOT NULL,
    "ticker"       TEXT NOT NULL,
    "name"         TEXT NOT NULL,
    "type"         "InvestmentType" NOT NULL DEFAULT 'FII',
    "sector"       "FiiSector",
    "currentPrice" DECIMAL(15,2),
    "color"        TEXT,
    "icon"         TEXT,
    "notes"        TEXT,
    "isActive"     BOOLEAN NOT NULL DEFAULT true,
    "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"    TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Investment_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Investment" ADD CONSTRAINT "Investment_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX "Investment_userId_ticker_key" ON "Investment"("userId", "ticker");
CREATE INDEX "Investment_userId_idx" ON "Investment"("userId");
CREATE INDEX "Investment_userId_type_idx" ON "Investment"("userId", "type");

-- CreateTable InvestmentOperation
CREATE TABLE "InvestmentOperation" (
    "id"            TEXT NOT NULL,
    "userId"        TEXT NOT NULL,
    "investmentId"  TEXT NOT NULL,
    "type"          "InvestmentOperationType" NOT NULL,
    "quantity"      DECIMAL(15,6) NOT NULL,
    "price"         DECIMAL(15,4) NOT NULL,
    "fees"          DECIMAL(15,2) NOT NULL DEFAULT 0,
    "totalAmount"   DECIMAL(15,2) NOT NULL,
    "date"          TIMESTAMP(3) NOT NULL,
    "accountId"     TEXT NOT NULL,
    "transactionId" TEXT,
    "notes"         TEXT,
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"     TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvestmentOperation_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "InvestmentOperation" ADD CONSTRAINT "InvestmentOperation_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InvestmentOperation" ADD CONSTRAINT "InvestmentOperation_investmentId_fkey"
    FOREIGN KEY ("investmentId") REFERENCES "Investment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InvestmentOperation" ADD CONSTRAINT "InvestmentOperation_accountId_fkey"
    FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InvestmentOperation" ADD CONSTRAINT "InvestmentOperation_transactionId_fkey"
    FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE UNIQUE INDEX "InvestmentOperation_transactionId_key" ON "InvestmentOperation"("transactionId");
CREATE INDEX "InvestmentOperation_userId_idx" ON "InvestmentOperation"("userId");
CREATE INDEX "InvestmentOperation_investmentId_idx" ON "InvestmentOperation"("investmentId");
CREATE INDEX "InvestmentOperation_investmentId_date_idx" ON "InvestmentOperation"("investmentId", "date");
CREATE INDEX "InvestmentOperation_userId_date_idx" ON "InvestmentOperation"("userId", "date");

-- CreateTable InvestmentDividend
CREATE TABLE "InvestmentDividend" (
    "id"             TEXT NOT NULL,
    "userId"         TEXT NOT NULL,
    "investmentId"   TEXT NOT NULL,
    "amountPerShare" DECIMAL(15,6) NOT NULL,
    "quantity"       DECIMAL(15,6) NOT NULL,
    "totalAmount"    DECIMAL(15,2) NOT NULL,
    "paymentDate"    TIMESTAMP(3) NOT NULL,
    "referenceDate"  TIMESTAMP(3),
    "accountId"      TEXT NOT NULL,
    "transactionId"  TEXT,
    "notes"          TEXT,
    "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InvestmentDividend_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "InvestmentDividend" ADD CONSTRAINT "InvestmentDividend_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InvestmentDividend" ADD CONSTRAINT "InvestmentDividend_investmentId_fkey"
    FOREIGN KEY ("investmentId") REFERENCES "Investment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InvestmentDividend" ADD CONSTRAINT "InvestmentDividend_accountId_fkey"
    FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InvestmentDividend" ADD CONSTRAINT "InvestmentDividend_transactionId_fkey"
    FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE UNIQUE INDEX "InvestmentDividend_transactionId_key" ON "InvestmentDividend"("transactionId");
CREATE INDEX "InvestmentDividend_userId_idx" ON "InvestmentDividend"("userId");
CREATE INDEX "InvestmentDividend_investmentId_idx" ON "InvestmentDividend"("investmentId");
CREATE INDEX "InvestmentDividend_investmentId_paymentDate_idx" ON "InvestmentDividend"("investmentId", "paymentDate");
CREATE INDEX "InvestmentDividend_userId_paymentDate_idx" ON "InvestmentDividend"("userId", "paymentDate");
