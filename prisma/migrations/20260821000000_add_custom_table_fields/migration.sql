CREATE TABLE "CustomTableField" (
    "id" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "clientId" TEXT,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'TEXT',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomTableField_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CustomTableField_module_clientId_idx" ON "CustomTableField"("module", "clientId");

CREATE TABLE "CustomTableFieldValue" (
    "id" TEXT NOT NULL,
    "fieldId" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "value" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomTableFieldValue_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CustomTableFieldValue_fieldId_recordId_key" ON "CustomTableFieldValue"("fieldId", "recordId");
CREATE INDEX "CustomTableFieldValue_recordId_idx" ON "CustomTableFieldValue"("recordId");

ALTER TABLE "CustomTableFieldValue"
ADD CONSTRAINT "CustomTableFieldValue_fieldId_fkey"
FOREIGN KEY ("fieldId") REFERENCES "CustomTableField"("id") ON DELETE CASCADE ON UPDATE CASCADE;
