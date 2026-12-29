-- Passwords must never be stored in recoverable form.
ALTER TABLE "User" DROP COLUMN IF EXISTS "adminVisiblePassword";
