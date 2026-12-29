-- Convert any in-progress tasks to pending before removing the enum value
UPDATE "Task" SET status = 'PENDING' WHERE status = 'IN_PROGRESS';

-- Recreate TaskStatus enum without IN_PROGRESS
ALTER TYPE "TaskStatus" RENAME TO "TaskStatus_old";
CREATE TYPE "TaskStatus" AS ENUM ('PENDING', 'COMPLETED');
ALTER TABLE "Task" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Task" ALTER COLUMN "status" TYPE "TaskStatus" USING ("status"::text::"TaskStatus");
ALTER TABLE "Task" ALTER COLUMN "status" SET DEFAULT 'PENDING';
DROP TYPE "TaskStatus_old";
