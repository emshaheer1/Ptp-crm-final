import { prisma } from "@/lib/prisma";
import { randomUUID } from "crypto";
import {
  isCustomFieldType,
  parseCustomFieldOptions,
  type CustomFieldType,
} from "@/lib/custom-table-fields";

export type { CustomFieldType } from "@/lib/custom-table-fields";
export { parseCustomFieldOptions } from "@/lib/custom-table-fields";

export type CustomTableFieldRow = {
  id: string;
  module: string;
  clientId: string | null;
  name: string;
  type: CustomFieldType;
  sortOrder: number;
  options: string[];
};

type CustomTableFieldDbRow = {
  id: string;
  module: string;
  clientId: string | null;
  name: string;
  type: string;
  sortOrder: number;
  options: string | null;
};

export type CustomTableFieldValueRow = {
  fieldId: string;
  recordId: string;
  value: string;
};

function mapField(row: CustomTableFieldDbRow): CustomTableFieldRow {
  const type = isCustomFieldType(row.type) ? row.type : "TEXT";
  return {
    id: row.id,
    module: row.module,
    clientId: row.clientId,
    name: row.name,
    type,
    sortOrder: Number(row.sortOrder),
    options: parseCustomFieldOptions(row.options),
  };
}

export async function listCustomTableFields(module: string, clientId?: string | null) {
  const rows = clientId
    ? await prisma.$queryRaw<CustomTableFieldDbRow[]>`
        SELECT id, module, "clientId", name, type, "sortOrder", options
        FROM "CustomTableField"
        WHERE module = ${module} AND "clientId" = ${clientId}
        ORDER BY "sortOrder" ASC, "createdAt" ASC
      `
    : await prisma.$queryRaw<CustomTableFieldDbRow[]>`
        SELECT id, module, "clientId", name, type, "sortOrder", options
        FROM "CustomTableField"
        WHERE module = ${module} AND "clientId" IS NULL
        ORDER BY "sortOrder" ASC, "createdAt" ASC
      `;

  return rows.map(mapField);
}

export async function findCustomTableField(id: string) {
  const rows = await prisma.$queryRaw<CustomTableFieldDbRow[]>`
    SELECT id, module, "clientId", name, type, "sortOrder", options
    FROM "CustomTableField"
    WHERE id = ${id}
    LIMIT 1
  `;
  return rows[0] ? mapField(rows[0]) : null;
}

export async function createCustomTableField(data: {
  module: string;
  clientId?: string | null;
  name: string;
  type?: string;
  options?: string[];
}) {
  const id = randomUUID();
  const type = (data.type?.trim() || "TEXT").toUpperCase();
  const clientId = data.clientId || null;
  const uniqueOptions = [
    ...new Set((data.options ?? []).map((option) => option.trim()).filter(Boolean)),
  ];
  const options =
    type === "DROPDOWN" ? JSON.stringify(uniqueOptions) : null;

  const maxRows = clientId
    ? await prisma.$queryRaw<Array<{ max: number | null }>>`
        SELECT MAX("sortOrder") AS max
        FROM "CustomTableField"
        WHERE module = ${data.module} AND "clientId" = ${clientId}
      `
    : await prisma.$queryRaw<Array<{ max: number | null }>>`
        SELECT MAX("sortOrder") AS max
        FROM "CustomTableField"
        WHERE module = ${data.module} AND "clientId" IS NULL
      `;

  const sortOrder = Number(maxRows[0]?.max ?? -1) + 1;
  const now = new Date();

  await prisma.$executeRaw`
    INSERT INTO "CustomTableField"
      (id, module, "clientId", name, type, options, "sortOrder", "createdAt", "updatedAt")
    VALUES
      (${id}, ${data.module}, ${clientId}, ${data.name.trim()}, ${type}, ${options}, ${sortOrder}, ${now}, ${now})
  `;

  return {
    id,
    module: data.module,
    clientId,
    name: data.name.trim(),
    type: type as CustomFieldType,
    sortOrder,
    options: parseCustomFieldOptions(options),
  } satisfies CustomTableFieldRow;
}

export async function deleteCustomTableField(id: string) {
  await prisma.$executeRaw`
    DELETE FROM "CustomTableField" WHERE id = ${id}
  `;
}

export async function listCustomTableFieldValuesForModule(
  module: string,
  clientId?: string | null,
) {
  if (clientId) {
    return prisma.$queryRaw<CustomTableFieldValueRow[]>`
      SELECT v."fieldId", v."recordId", v.value
      FROM "CustomTableFieldValue" v
      INNER JOIN "CustomTableField" f ON f.id = v."fieldId"
      WHERE f.module = ${module} AND f."clientId" = ${clientId}
    `;
  }

  return prisma.$queryRaw<CustomTableFieldValueRow[]>`
    SELECT v."fieldId", v."recordId", v.value
    FROM "CustomTableFieldValue" v
    INNER JOIN "CustomTableField" f ON f.id = v."fieldId"
    WHERE f.module = ${module} AND f."clientId" IS NULL
  `;
}

export async function upsertCustomTableFieldValue(data: {
  fieldId: string;
  recordId: string;
  value: string;
}) {
  const id = randomUUID();
  const now = new Date();
  const value = data.value.trim();

  await prisma.$executeRaw`
    INSERT INTO "CustomTableFieldValue" (id, "fieldId", "recordId", value, "updatedAt")
    VALUES (${id}, ${data.fieldId}, ${data.recordId}, ${value}, ${now})
    ON CONFLICT ("fieldId", "recordId")
    DO UPDATE SET value = EXCLUDED.value, "updatedAt" = EXCLUDED."updatedAt"
  `;

  return { fieldId: data.fieldId, recordId: data.recordId, value };
}

export async function deleteCustomTableFieldValue(fieldId: string, recordId: string) {
  await prisma.$executeRaw`
    DELETE FROM "CustomTableFieldValue"
    WHERE "fieldId" = ${fieldId} AND "recordId" = ${recordId}
  `;
}
