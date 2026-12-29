-- Catch-up for tables/columns that existed locally via db push but had no migration.

-- User: username login + presence
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "username" TEXT;
UPDATE "User"
SET "username" = split_part(COALESCE("email", "id"), '@', 1)
WHERE "username" IS NULL OR "username" = '';
ALTER TABLE "User" ALTER COLUMN "username" SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "User_username_key" ON "User"("username");
ALTER TABLE "User" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "lastSeenAt" TIMESTAMP(3);

ALTER TYPE "ActivityAction" ADD VALUE IF NOT EXISTS 'SEEN';

DO $$ BEGIN
    CREATE TYPE "ChatConversationType" AS ENUM ('DIRECT', 'GROUP');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "DizaBookkeepingStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "PtoRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'DENIED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "ChatConversation" (
    "id" TEXT NOT NULL,
    "type" "ChatConversationType" NOT NULL,
    "name" TEXT,
    "createdById" TEXT NOT NULL,
    "directKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChatConversation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ChatConversation_directKey_key" ON "ChatConversation"("directKey");
CREATE INDEX IF NOT EXISTS "ChatConversation_updatedAt_idx" ON "ChatConversation"("updatedAt" DESC);
CREATE INDEX IF NOT EXISTS "ChatConversation_type_idx" ON "ChatConversation"("type");

CREATE TABLE IF NOT EXISTS "ChatParticipant" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastReadAt" TIMESTAMP(3),

    CONSTRAINT "ChatParticipant_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ChatParticipant_conversationId_userId_key" ON "ChatParticipant"("conversationId", "userId");
CREATE INDEX IF NOT EXISTS "ChatParticipant_userId_idx" ON "ChatParticipant"("userId");

CREATE TABLE IF NOT EXISTS "ChatMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "replyToId" TEXT,
    "forwarded" BOOLEAN NOT NULL DEFAULT false,
    "pinnedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ChatMessage_conversationId_createdAt_idx" ON "ChatMessage"("conversationId", "createdAt");
CREATE INDEX IF NOT EXISTS "ChatMessage_senderId_idx" ON "ChatMessage"("senderId");
CREATE INDEX IF NOT EXISTS "ChatMessage_replyToId_idx" ON "ChatMessage"("replyToId");
CREATE INDEX IF NOT EXISTS "ChatMessage_conversationId_pinnedAt_idx" ON "ChatMessage"("conversationId", "pinnedAt");

CREATE TABLE IF NOT EXISTS "DizaBookkeepingTask" (
    "id" TEXT NOT NULL,
    "serialNumber" INTEGER NOT NULL,
    "taskName" TEXT NOT NULL,
    "taskDescription" TEXT NOT NULL,
    "actionOwner" TEXT NOT NULL,
    "informationDependency" TEXT NOT NULL,
    "informationProvider" TEXT,
    "dueDate" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DizaBookkeepingTask_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "DizaBookkeepingTask_serialNumber_key" ON "DizaBookkeepingTask"("serialNumber");
CREATE INDEX IF NOT EXISTS "DizaBookkeepingTask_serialNumber_idx" ON "DizaBookkeepingTask"("serialNumber");
CREATE INDEX IF NOT EXISTS "DizaBookkeepingTask_actionOwner_idx" ON "DizaBookkeepingTask"("actionOwner");

CREATE TABLE IF NOT EXISTS "DizaBookkeepingMonthStatus" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "status" "DizaBookkeepingStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DizaBookkeepingMonthStatus_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "DizaBookkeepingMonthStatus_taskId_year_month_key" ON "DizaBookkeepingMonthStatus"("taskId", "year", "month");
CREATE INDEX IF NOT EXISTS "DizaBookkeepingMonthStatus_year_month_idx" ON "DizaBookkeepingMonthStatus"("year", "month");
CREATE INDEX IF NOT EXISTS "DizaBookkeepingMonthStatus_status_idx" ON "DizaBookkeepingMonthStatus"("status");

CREATE TABLE IF NOT EXISTS "FranchiseTaxTrackerRecord" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL DEFAULT 2026,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "companyName" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT '',
    "extension" TEXT NOT NULL DEFAULT '',
    "taxpayerNum" TEXT NOT NULL DEFAULT '',
    "webfileNumber" TEXT NOT NULL DEFAULT '',
    "accountStatus" TEXT NOT NULL DEFAULT '',
    "filingStatus" TEXT NOT NULL DEFAULT '',
    "payment" TEXT NOT NULL DEFAULT '',
    "comments" TEXT NOT NULL DEFAULT '',
    "additionalNotes" TEXT NOT NULL DEFAULT '',
    "clientId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FranchiseTaxTrackerRecord_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "FranchiseTaxTrackerRecord_year_sortOrder_idx" ON "FranchiseTaxTrackerRecord"("year", "sortOrder");

CREATE TABLE IF NOT EXISTS "PtoStaffBlock" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "staffName" TEXT NOT NULL,
    "employeeEmail" TEXT NOT NULL DEFAULT '',
    "effectiveDate" TEXT NOT NULL DEFAULT '',
    "totalHoursMax" TEXT NOT NULL DEFAULT '56',
    "totalApplied" TEXT NOT NULL DEFAULT '0',
    "remaining" TEXT NOT NULL DEFAULT '56',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PtoStaffBlock_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PtoStaffBlock_year_sortOrder_idx" ON "PtoStaffBlock"("year", "sortOrder");

CREATE TABLE IF NOT EXISTS "PtoEntry" (
    "id" TEXT NOT NULL,
    "blockId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "ptoDate" TEXT NOT NULL DEFAULT '',
    "hours" TEXT NOT NULL DEFAULT '',
    "approvedBy" TEXT NOT NULL DEFAULT '',
    "reason" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PtoEntry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PtoEntry_blockId_sortOrder_idx" ON "PtoEntry"("blockId", "sortOrder");

CREATE TABLE IF NOT EXISTS "PtoRequest" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "staffName" TEXT NOT NULL,
    "employeeEmail" TEXT NOT NULL,
    "requesterName" TEXT NOT NULL,
    "requesterEmail" TEXT NOT NULL,
    "ptoDate" TEXT NOT NULL,
    "hours" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "approverName" TEXT NOT NULL,
    "status" "PtoRequestStatus" NOT NULL DEFAULT 'PENDING',
    "decidedByEmail" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PtoRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PtoRequest_year_status_createdAt_idx" ON "PtoRequest"("year", "status", "createdAt" DESC);

CREATE TABLE IF NOT EXISTS "ClientChargeSheet" (
    "id" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "service" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "frequency" TEXT NOT NULL DEFAULT '',
    "startingFee" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientChargeSheet_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ClientChargeSheet_sortOrder_idx" ON "ClientChargeSheet"("sortOrder");
CREATE INDEX IF NOT EXISTS "ClientChargeSheet_service_idx" ON "ClientChargeSheet"("service");

CREATE TABLE IF NOT EXISTS "MailTrackingRecord" (
    "id" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "mailingDate" TEXT NOT NULL DEFAULT '',
    "clientName" TEXT NOT NULL DEFAULT '',
    "companyName" TEXT NOT NULL DEFAULT '',
    "documentType" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "trackingNumber" TEXT NOT NULL DEFAULT '',
    "receivingDate" TEXT NOT NULL DEFAULT '',
    "clientId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MailTrackingRecord_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "MailTrackingRecord_sortOrder_idx" ON "MailTrackingRecord"("sortOrder");
CREATE INDEX IF NOT EXISTS "MailTrackingRecord_clientName_idx" ON "MailTrackingRecord"("clientName");
CREATE INDEX IF NOT EXISTS "MailTrackingRecord_mailingDate_idx" ON "MailTrackingRecord"("mailingDate");

DO $$ BEGIN
    ALTER TABLE "ChatConversation"
      ADD CONSTRAINT "ChatConversation_createdById_fkey"
      FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "ChatParticipant"
      ADD CONSTRAINT "ChatParticipant_conversationId_fkey"
      FOREIGN KEY ("conversationId") REFERENCES "ChatConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "ChatParticipant"
      ADD CONSTRAINT "ChatParticipant_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "ChatMessage"
      ADD CONSTRAINT "ChatMessage_conversationId_fkey"
      FOREIGN KEY ("conversationId") REFERENCES "ChatConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "ChatMessage"
      ADD CONSTRAINT "ChatMessage_senderId_fkey"
      FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "ChatMessage"
      ADD CONSTRAINT "ChatMessage_replyToId_fkey"
      FOREIGN KEY ("replyToId") REFERENCES "ChatMessage"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "DizaBookkeepingMonthStatus"
      ADD CONSTRAINT "DizaBookkeepingMonthStatus_taskId_fkey"
      FOREIGN KEY ("taskId") REFERENCES "DizaBookkeepingTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "FranchiseTaxTrackerRecord"
      ADD CONSTRAINT "FranchiseTaxTrackerRecord_clientId_fkey"
      FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "PtoEntry"
      ADD CONSTRAINT "PtoEntry_blockId_fkey"
      FOREIGN KEY ("blockId") REFERENCES "PtoStaffBlock"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "MailTrackingRecord"
      ADD CONSTRAINT "MailTrackingRecord_clientId_fkey"
      FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
