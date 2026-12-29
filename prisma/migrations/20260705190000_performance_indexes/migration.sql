-- Performance indexes for common list and filter queries
CREATE INDEX "Client_category_name_idx" ON "Client"("category", "name");
CREATE INDEX "Client_name_idx" ON "Client"("name");
CREATE INDEX "Client_updatedAt_idx" ON "Client"("updatedAt" DESC);

CREATE INDEX "TaxDeadline_dueDate_status_idx" ON "TaxDeadline"("dueDate", "status");

CREATE INDEX "Task_assigneeId_status_idx" ON "Task"("assigneeId", "status");
CREATE INDEX "Task_dueDate_idx" ON "Task"("dueDate");
CREATE INDEX "Task_createdAt_idx" ON "Task"("createdAt" DESC);

CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt" DESC);
CREATE INDEX "Notification_userId_read_idx" ON "Notification"("userId", "read");

CREATE INDEX "LoginSession_userId_loginAt_idx" ON "LoginSession"("userId", "loginAt" DESC);

CREATE INDEX "ActivityLog_createdAt_idx" ON "ActivityLog"("createdAt" DESC);
