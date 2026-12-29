-- Align live Postgres with the local dump so Client / work log COPY can succeed.

ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "confidentialDataEncrypted" TEXT;

ALTER TABLE "ActivityLog" ADD COLUMN IF NOT EXISTS "entityPath" TEXT;

ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PTO_DENIED';
