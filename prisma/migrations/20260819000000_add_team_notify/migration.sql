-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'TEAM_NOTIFY';

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "senderId" TEXT;
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "senderName" TEXT;
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "documentLabel" TEXT;
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "fieldLabel" TEXT;
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "clientName" TEXT;
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "notifyClientId" TEXT;
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "pagePath" TEXT;

-- AddForeignKey
ALTER TABLE "Notification" DROP CONSTRAINT IF EXISTS "Notification_senderId_fkey";
ALTER TABLE "Notification"
  ADD CONSTRAINT "Notification_senderId_fkey"
  FOREIGN KEY ("senderId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Notification_userId_type_createdAt_idx"
  ON "Notification"("userId", "type", "createdAt" DESC);
