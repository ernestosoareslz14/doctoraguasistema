-- Migration: Módulo PDV e Caixa (valores em centavos)

CREATE TYPE "CashRegisterStatus" AS ENUM ('ABERTO', 'FECHADO');
CREATE TYPE "CashMovementType" AS ENUM ('SANGRIA', 'SUPRIMENTO');

CREATE TABLE "cash_register_sessions" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "unitName" TEXT NOT NULL DEFAULT 'Matriz São Luís',
  "openedByUserId" TEXT NOT NULL,
  "openedByUserName" TEXT NOT NULL,
  "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "closedByUserId" TEXT,
  "closedByUserName" TEXT,
  "closedAt" TIMESTAMP(3),
  "openingAmountCents" INTEGER NOT NULL DEFAULT 0,
  "expectedAmountCents" INTEGER NOT NULL DEFAULT 0,
  "countedAmountCents" INTEGER,
  "differenceCents" INTEGER,
  "closingJustification" TEXT,
  "status" "CashRegisterStatus" NOT NULL DEFAULT 'ABERTO',
  CONSTRAINT "cash_register_sessions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "cash_register_sessions_code_key" ON "cash_register_sessions"("code");
CREATE INDEX "cash_register_sessions_status_idx" ON "cash_register_sessions"("status");
CREATE INDEX "cash_register_sessions_openedAt_idx" ON "cash_register_sessions"("openedAt");

CREATE TABLE "cash_register_movements" (
  "id" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "type" "CashMovementType" NOT NULL,
  "amountCents" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "performedByUserId" TEXT NOT NULL,
  "performedByName" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cash_register_movements_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "cash_register_movements_sessionId_idx" ON "cash_register_movements"("sessionId");

ALTER TABLE "cash_register_movements"
  ADD CONSTRAINT "cash_register_movements_sessionId_fkey"
  FOREIGN KEY ("sessionId") REFERENCES "cash_register_sessions"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- Permitir consumidor final sem cliente cadastrado e vincular sessão de caixa e cancelamento em sales
ALTER TABLE "sales" ALTER COLUMN "customerId" DROP NOT NULL;
ALTER TABLE "sales" ADD COLUMN "cashSessionId" TEXT;
ALTER TABLE "sales" ADD COLUMN "cancelledByUserId" TEXT;
ALTER TABLE "sales" ADD COLUMN "cancelledAt" TIMESTAMP(3);
ALTER TABLE "sales" ADD COLUMN "cancelReason" TEXT;

CREATE INDEX "sales_cashSessionId_idx" ON "sales"("cashSessionId");

ALTER TABLE "sales"
  ADD CONSTRAINT "sales_cashSessionId_fkey"
  FOREIGN KEY ("cashSessionId") REFERENCES "cash_register_sessions"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "sale_payments" (
  "id" TEXT NOT NULL,
  "saleId" TEXT NOT NULL,
  "method" "PaymentMethod" NOT NULL,
  "amountCents" INTEGER NOT NULL,
  "installments" INTEGER NOT NULL DEFAULT 1,
  "receivedAmountCents" INTEGER,
  "changeCents" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sale_payments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "sale_payments_saleId_idx" ON "sale_payments"("saleId");

ALTER TABLE "sale_payments"
  ADD CONSTRAINT "sale_payments_saleId_fkey"
  FOREIGN KEY ("saleId") REFERENCES "sales"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
