-- CreateEnum
CREATE TYPE "PersonalTodoStatus" AS ENUM ('PENDING', 'COMPLETED');

-- CreateEnum
CREATE TYPE "PersonalTodoPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "WorkHistoryActionType" AS ENUM ('CREATED', 'UPDATED', 'DELETED', 'STATUS_CHANGED', 'NOTES', 'OTHER');

-- CreateTable
CREATE TABLE "PersonalTodo" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "dueDate" TIMESTAMP(3),
    "priority" "PersonalTodoPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "PersonalTodoStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "PersonalTodo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonalNote" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "clientId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PersonalNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkHistoryEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "actionType" "WorkHistoryActionType" NOT NULL,
    "actionDescription" TEXT NOT NULL,
    "entityType" TEXT,
    "entityId" TEXT,
    "entityName" TEXT,
    "entityPath" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkHistoryEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PersonalTodo_userId_status_idx" ON "PersonalTodo"("userId", "status");

-- CreateIndex
CREATE INDEX "PersonalTodo_userId_dueDate_idx" ON "PersonalTodo"("userId", "dueDate");

-- CreateIndex
CREATE INDEX "PersonalTodo_userId_createdAt_idx" ON "PersonalTodo"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "PersonalNote_userId_isPinned_updatedAt_idx" ON "PersonalNote"("userId", "isPinned", "updatedAt" DESC);

-- CreateIndex
CREATE INDEX "PersonalNote_userId_createdAt_idx" ON "PersonalNote"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "PersonalNote_clientId_idx" ON "PersonalNote"("clientId");

-- CreateIndex
CREATE INDEX "WorkHistoryEntry_userId_createdAt_idx" ON "WorkHistoryEntry"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "WorkHistoryEntry_userId_actionType_idx" ON "WorkHistoryEntry"("userId", "actionType");

-- AddForeignKey
ALTER TABLE "PersonalTodo" ADD CONSTRAINT "PersonalTodo_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalNote" ADD CONSTRAINT "PersonalNote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalNote" ADD CONSTRAINT "PersonalNote_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkHistoryEntry" ADD CONSTRAINT "WorkHistoryEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
