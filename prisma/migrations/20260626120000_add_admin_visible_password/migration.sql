ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "adminVisiblePassword" TEXT;

UPDATE "User" SET "adminVisiblePassword" = 'password123' WHERE "adminVisiblePassword" IS NULL;
