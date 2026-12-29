"use client";

import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TableCell, TableHead } from "@/components/ui/table";
import { useConfirm } from "@/components/ui/confirm-provider";
import type {
  CustomTableField,
  CustomTableFieldsController,
} from "@/hooks/use-custom-table-fields";
import { formatDate } from "@/lib/utils";
import { toDateInputValue } from "@/lib/date-input";

const EMPTY_DROPDOWN = "__none__";

export function formatCustomFieldValue(field: CustomTableField, value: string) {
  if (!value) return "—";
  if (field.type === "DATE") return formatDate(value);
  return value;
}

export function CustomFieldHeads({
  custom,
  branded = false,
  canRemove = true,
}: {
  custom: CustomTableFieldsController;
  branded?: boolean;
  canRemove?: boolean;
}) {
  const confirm = useConfirm();

  return (
    <>
      {custom.fields.map((field) => (
        <TableHead
          key={field.id}
          className={`whitespace-nowrap ${branded ? "text-white" : ""}`}
        >
          <span className="inline-flex items-center gap-1">
            {field.name}
            {canRemove && (
              <button
                type="button"
                className={`ml-1 rounded p-0.5 ${
                  branded
                    ? "text-white/70 hover:bg-white/15 hover:text-white"
                    : "text-muted-foreground hover:bg-secondary hover:text-ink"
                }`}
                aria-label={`Remove ${field.name}`}
                onClick={async (event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  const ok = await confirm({
                    action: "delete",
                    title: "Remove custom field?",
                    description: `Remove “${field.name}” from this table? Values in this column will be deleted.`,
                  });
                  if (ok) await custom.removeField(field.id);
                }}
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </span>
        </TableHead>
      ))}
    </>
  );
}

export function CustomFieldCells({
  custom,
  recordId,
}: {
  custom: CustomTableFieldsController;
  recordId: string;
  canEdit?: boolean;
}) {
  return (
    <>
      {custom.fields.map((field) => {
        const value = custom.getValue(recordId, field.id);
        const display = formatCustomFieldValue(field, value);
        return (
          <TableCell key={field.id} className="whitespace-nowrap">
            {display === "—" ? (
              <span className="text-muted-foreground">—</span>
            ) : (
              display
            )}
          </TableCell>
        );
      })}
    </>
  );
}

export function CustomFieldEditFields({
  custom,
  values,
  onChange,
}: {
  custom: CustomTableFieldsController;
  values: Record<string, string>;
  onChange: (fieldId: string, value: string) => void;
}) {
  if (custom.fields.length === 0) return null;

  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <p className="text-sm font-medium">Custom fields</p>
      {custom.fields.map((field) => {
        const value = values[field.id] ?? "";
        return (
          <div key={field.id} className="space-y-2">
            <Label htmlFor={`custom-edit-${field.id}`}>{field.name}</Label>
            {field.type === "DATE" ? (
              <Input
                id={`custom-edit-${field.id}`}
                type="date"
                value={toDateInputValue(value)}
                onChange={(event) => onChange(field.id, event.target.value)}
              />
            ) : field.type === "DROPDOWN" ? (
              <Select
                value={value || EMPTY_DROPDOWN}
                onValueChange={(next) =>
                  onChange(field.id, next === EMPTY_DROPDOWN ? "" : next)
                }
              >
                <SelectTrigger id={`custom-edit-${field.id}`}>
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={EMPTY_DROPDOWN}>Select</SelectItem>
                  {field.options.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                id={`custom-edit-${field.id}`}
                value={value}
                placeholder="Enter text"
                onChange={(event) => onChange(field.id, event.target.value)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function customFieldPdfColumns(custom: CustomTableFieldsController) {
  return custom.fields.map((field) => ({
    header: field.name,
    cell: (row: { id: string }) =>
      formatCustomFieldValue(field, custom.getValue(row.id, field.id)),
  }));
}
