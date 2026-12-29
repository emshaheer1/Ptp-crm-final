"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CustomFieldType } from "@/lib/custom-table-fields";

export type CustomTableField = {
  id: string;
  module: string;
  clientId: string | null;
  name: string;
  type: CustomFieldType;
  sortOrder: number;
  options: string[];
};

type CustomValues = Record<string, Record<string, string>>;

type UseCustomTableFieldsOptions = {
  module: string;
  clientId?: string | null;
};

export function useCustomTableFields({
  module,
  clientId,
}: UseCustomTableFieldsOptions) {
  const [fields, setFields] = useState<CustomTableField[]>([]);
  const [values, setValues] = useState<CustomValues>({});
  const [pendingValues, setPendingValues] = useState<Record<string, string>>({});
  const pendingValuesRef = useRef<Record<string, string>>({});
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ module });
    if (clientId) params.set("clientId", clientId);
    const res = await fetch(`/api/custom-table-fields?${params.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = await res.json();
    setFields(
      (data.fields ?? []).map((field: CustomTableField) => ({
        ...field,
        type: field.type || "TEXT",
        options: Array.isArray(field.options) ? field.options : [],
      })),
    );
    setValues(data.values ?? {});
  }, [module, clientId]);

  useEffect(() => {
    void load();
  }, [load]);

  const openModal = useCallback(() => setModalOpen(true), []);
  const closeModal = useCallback(() => setModalOpen(false), []);

  const addField = useCallback(
    async (
      name: string,
      type: CustomFieldType,
      options?: string[],
      initialValue?: string,
    ) => {
      const res = await fetch("/api/custom-table-fields", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          module,
          clientId: clientId || undefined,
          name,
          type,
          options,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(
          typeof data.error === "string" ? data.error : "Failed to add custom field.",
        );
      }
      const field: CustomTableField = await res.json();
      setFields((prev) => [...prev, field]);
      const value = initialValue?.trim() ?? "";
      if (value) {
        pendingValuesRef.current = {
          ...pendingValuesRef.current,
          [field.id]: value,
        };
        setPendingValues({ ...pendingValuesRef.current });
      }
      setModalOpen(false);
    },
    [module, clientId],
  );

  const removeField = useCallback(async (id: string) => {
    const res = await fetch("/api/custom-table-fields", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) return;
    setFields((prev) => prev.filter((field) => field.id !== id));
    setValues((prev) => {
      const next = { ...prev };
      for (const recordId of Object.keys(next)) {
        const copy = { ...next[recordId] };
        delete copy[id];
        next[recordId] = copy;
      }
      return next;
    });
  }, []);

  const saveValue = useCallback(
    async (recordId: string, fieldId: string, value: string) => {
      const nextValue = value.trim();
      setValues((prev) => {
        const next = { ...prev };
        const recordValues = { ...(next[recordId] ?? {}) };
        if (nextValue) {
          recordValues[fieldId] = nextValue;
        } else {
          delete recordValues[fieldId];
        }
        if (Object.keys(recordValues).length === 0) {
          delete next[recordId];
        } else {
          next[recordId] = recordValues;
        }
        return next;
      });
      await fetch("/api/custom-table-fields/values", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fieldId, recordId, value: nextValue }),
      });
    },
    [],
  );

  const getValue = useCallback(
    (recordId: string, fieldId: string) => values[recordId]?.[fieldId] ?? "",
    [values],
  );

  const valuesForRecord = useCallback(
    (recordId: string) => {
      const current = values[recordId] ?? {};
      return Object.fromEntries(
        fields.map((field) => [field.id, current[field.id] ?? ""]),
      );
    },
    [fields, values],
  );

  const saveRecordValues = useCallback(
    async (recordId: string, nextValues: Record<string, string>) => {
      await Promise.all(
        fields.map((field) =>
          saveValue(recordId, field.id, nextValues[field.id] ?? ""),
        ),
      );
    },
    [fields, saveValue],
  );

  const applyPendingValues = useCallback(async (recordId: string) => {
    const pending = { ...pendingValuesRef.current };
    if (Object.keys(pending).length === 0) return;
    pendingValuesRef.current = {};
    setPendingValues({});
    await Promise.all(
      Object.entries(pending).map(([fieldId, value]) =>
        saveValue(recordId, fieldId, value),
      ),
    );
  }, [saveValue]);

  const clearPendingValues = useCallback(() => {
    pendingValuesRef.current = {};
    setPendingValues({});
  }, []);

  const getPendingValues = useCallback(
    () => ({ ...pendingValuesRef.current }),
    [],
  );

  const searchValues = useCallback(
    (recordId: string) => Object.values(values[recordId] ?? {}),
    [values],
  );

  return useMemo(
    () => ({
      fields,
      modalOpen,
      openModal,
      closeModal,
      addField,
      removeField,
      saveValue,
      valuesForRecord,
      saveRecordValues,
      applyPendingValues,
      pendingValues,
      getPendingValues,
      clearPendingValues,
      getValue,
      searchValues,
    }),
    [
      fields,
      modalOpen,
      openModal,
      closeModal,
      addField,
      removeField,
      saveValue,
      valuesForRecord,
      saveRecordValues,
      applyPendingValues,
      pendingValues,
      getPendingValues,
      clearPendingValues,
      getValue,
      searchValues,
    ],
  );
}

export function useCustomFieldForm(custom: CustomTableFieldsController) {
  const [values, setValues] = useState<Record<string, string>>({});

  const mergedValues = useMemo(
    () => ({ ...values, ...custom.pendingValues }),
    [values, custom.pendingValues],
  );

  const load = useCallback(
    (recordId: string) => {
      setValues(custom.valuesForRecord(recordId));
    },
    [custom],
  );

  const clear = useCallback(() => setValues({}), []);

  const setField = useCallback((fieldId: string, value: string) => {
    setValues((prev) => ({ ...prev, [fieldId]: value }));
  }, []);

  const save = useCallback(
    async (recordId: string) => {
      await custom.saveRecordValues(recordId, {
        ...values,
        ...custom.getPendingValues(),
      });
      custom.clearPendingValues();
    },
    [custom, values],
  );

  return { values: mergedValues, setField, load, clear, save };
}

export type CustomTableFieldsController = ReturnType<typeof useCustomTableFields>;
