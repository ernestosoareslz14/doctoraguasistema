-- Migration: Trilha de Auditoria (diff + America/Fortaleza), Logs de Backup Diário e LGPD

ALTER TABLE "audit_logs" ADD COLUMN "diffJson" TEXT;
ALTER TABLE "audit_logs" ADD COLUMN "timestampFortaleza" TEXT;

CREATE TABLE "backup_logs" (
  "id" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "destinationType" TEXT NOT NULL DEFAULT 'LOCAL',
  "destinationPath" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "fileSizeBytes" INTEGER NOT NULL DEFAULT 0,
  "retentionRule" TEXT NOT NULL DEFAULT '7 diários + 4 semanais',
  "errorMessage" TEXT,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMP(3),
  "triggeredBy" TEXT NOT NULL DEFAULT 'CRON_DIARIO',
  CONSTRAINT "backup_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "backup_logs_startedAt_idx" ON "backup_logs"("startedAt");
CREATE INDEX "backup_logs_status_idx" ON "backup_logs"("status");

ALTER TABLE "customers" ADD COLUMN "consentWhatsapp" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "customers" ADD COLUMN "consentEmail" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "customers" ADD COLUMN "consentSms" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "customers" ADD COLUMN "consentDate" TIMESTAMP(3);
ALTER TABLE "customers" ADD COLUMN "consentOrigin" TEXT;
ALTER TABLE "customers" ADD COLUMN "isAnonymized" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "customers" ADD COLUMN "anonymizedAt" TIMESTAMP(3);

ALTER TABLE "technicians" ADD COLUMN "gpsConsentVersion" TEXT;
ALTER TABLE "technicians" ADD COLUMN "firstAccessConsentAt" TIMESTAMP(3);

ALTER TABLE "technician_shifts" ADD COLUMN "gpsConsentVersion" TEXT;
ALTER TABLE "technician_shifts" ADD COLUMN "gpsConsentAt" TIMESTAMP(3);
