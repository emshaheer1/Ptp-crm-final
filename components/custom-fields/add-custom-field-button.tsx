"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CustomTableFieldsController } from "@/hooks/use-custom-table-fields";
import {
  CUSTOM_FIELD_TYPE_OPTIONS,
  type CustomFieldType,
} from "@/lib/custom-table-fields";

type AddCustomFieldButtonProps = {
  custom: CustomTableFieldsController;
};

const EMPTY_OPTIONS = ["", ""];

export function AddCustomFieldButton({ custom }: AddCustomFieldButtonProps) {
  const [name, setName] = useState("");
  const [type, setType] = useState<CustomFieldType>("TEXT");
  const [options, setOptions] = useState<string[]>(EMPTY_OPTIONS);
  const [textValue, setTextValue] = useState("");
  const [dateValue, setDateValue] = useState("");
  const [dropdownValue, setDropdownValue] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function reset() {
    setName("");
    setType("TEXT");
    setOptions(["", ""]);
    setTextValue("");
    setDateValue("");
    setDropdownValue("");
    setError("");
    setSaving(false);
  }

  function filledOptions() {
    return options.map((option) => option.trim()).filter(Boolean);
  }

  function initialValue() {
    if (type === "TEXT") return textValue;
    if (type === "DATE") return dateValue;
    if (type === "DROPDOWN") return dropdownValue;
    return "";
  }

  async function handleAdd() {
    if (!name.trim()) {
      setError("Field name is required.");
      return;
    }
    if (type === "DROPDOWN" && filledOptions().length < 2) {
      setError("Add at least two dropdown option names.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await custom.addField(
        name.trim(),
        type,
        type === "DROPDOWN" ? filledOptions() : undefined,
        initialValue(),
      );
      reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add custom field.");
      setSaving(false);
    }
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={custom.openModal}>
        <Plus className="h-4 w-4" />
        Add custom field
      </Button>
      <Dialog
        open={custom.modalOpen}
        onOpenChange={(open) => {
          if (!open) {
            custom.closeModal();
            reset();
          }
        }}
      >
        <DialogContent
          className="max-h-[90vh] overflow-y-auto sm:max-w-lg"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <DialogHeader>
            <DialogTitle>Add custom field</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Extra table columns only. They will not appear in Add Record.
            </p>
            <div className="space-y-2">
              <Label htmlFor="custom-field-name">Field name</Label>
              <Input
                id="custom-field-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Reference number"
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="custom-field-type">Field type</Label>
              <Select
                value={type}
                onValueChange={(value) => setType(value as CustomFieldType)}
              >
                <SelectTrigger id="custom-field-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CUSTOM_FIELD_TYPE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {type === "TEXT" && (
              <div className="space-y-2">
                <Label htmlFor="custom-field-text-value">Text</Label>
                <Input
                  id="custom-field-text-value"
                  value={textValue}
                  onChange={(event) => setTextValue(event.target.value)}
                  placeholder="Enter text"
                />
              </div>
            )}

            {type === "DATE" && (
              <div className="space-y-2">
                <Label htmlFor="custom-field-date-value">Date</Label>
                <Input
                  id="custom-field-date-value"
                  type="date"
                  value={dateValue}
                  onChange={(event) => setDateValue(event.target.value)}
                />
              </div>
            )}

            {type === "DROPDOWN" && (
              <div className="space-y-3 rounded-lg border border-border bg-secondary/40 p-3">
                <div>
                  <Label>Dropdown options</Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Add the names that will appear in the table dropdown. Two
                    options are required.
                  </p>
                </div>
                <div className="space-y-2">
                  {options.map((option, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <Input
                        value={option}
                        onChange={(event) => {
                          const next = [...options];
                          next[index] = event.target.value;
                          setOptions(next);
                        }}
                        placeholder={
                          index === 0
                            ? "e.g. Pending"
                            : index === 1
                              ? "e.g. Completed"
                              : `Option ${index + 1}`
                        }
                      />
                      {index >= 2 && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="shrink-0 text-muted-foreground hover:text-red-600"
                          aria-label={`Remove option ${index + 1}`}
                          onClick={() =>
                            setOptions(options.filter((_, i) => i !== index))
                          }
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setOptions([...options, ""])}
                  disabled={options.length >= 20}
                >
                  <Plus className="h-4 w-4" />
                  Add option
                </Button>
                {filledOptions().length >= 2 && (
                  <div className="space-y-2">
                    <Label>Value for this record</Label>
                    <Select
                      value={dropdownValue || undefined}
                      onValueChange={setDropdownValue}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select an option" />
                      </SelectTrigger>
                      <SelectContent>
                        {filledOptions().map((option) => (
                          <SelectItem key={option} value={option}>
                            {option}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            )}

            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <div className="flex gap-2">
              <Button type="button" disabled={saving} onClick={() => void handleAdd()}>
                Add
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  custom.closeModal();
                  reset();
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
