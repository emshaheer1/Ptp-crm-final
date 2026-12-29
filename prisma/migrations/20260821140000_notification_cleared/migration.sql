ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "cleared" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "Notification_userId_cleared_idx"
  ON "Notification"("userId", "cleared");
