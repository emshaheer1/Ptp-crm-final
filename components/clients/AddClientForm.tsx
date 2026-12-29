"use client";

import { ClientCategory, ClientStatus } from "@prisma/client";
import {
  BookOpen,
  Briefcase,
  ClipboardList,
  Landmark,
  Receipt,
  X,
} from "lucide-react";
import { FormEvent, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MultiSelectDropdown } from "@/components/clients/MultiSelectDropdown";
import { CLIENT_CATEGORY_LABELS } from "@/lib/client-categories";
import {
  CLIENT_EXTRA_FIELDS,
  isClientExtraFieldId,
  type ClientExtraFieldId,
} from "@/lib/client-extra-fields";
import {
  CLIENT_SERVICE_HREFS,
  CLIENT_SERVICES,
  clientServiceDescription,
} from "@/lib/client-services";
import { cn } from "@/lib/utils";
import { CLIENT_STATUS_OPTIONS } from "@/lib/client-status";
import { ClientStatusDot } from "@/components/clients/ClientStatusDot";
import { invalidatePageCache } from "@/lib/page-cache";
import { isUsStateCode, isUsZipCode, US_STATES } from "@/lib/us-address";

const NEW_CLIENT_TYPES = [ClientCategory.INDIVIDUAL, ClientCategory.BUSINESS] as const;

const serviceIcons = {
  book: BookOpen,
  receipt: Receipt,
  briefcase: Briefcase,
  landmark: Landmark,
  file: ClipboardList,
};

export type ClientProfileFormState = {
  category: "" | "INDIVIDUAL" | "BUSINESS" | "DIZA";
  name: string;
  companyName: string;
  email: string;
  phone: string;
  enabledServices: string[];
  status: ClientStatus;
  extraFields: ClientExtraFieldId[];
  addressStreet: string;
  addressUnit: string;
  addressCity: string;
  addressState: string;
  addressZip: string;
  feinNumber: string;
  fileNumber: string;
};

export function clientToFormState(client: {
  name: string;
  email: string | null;
  phone: string | null;
  category: string;
  status: string;
  companyName: string;
  enabledServices: string[];
  extraFields: string[];
  addressStreet: string;
  addressUnit: string;
  addressCity: string;
  addressState: string;
  addressZip: string;
  feinNumber: string;
  fileNumber: string;
}): ClientProfileFormState {
  const category =
    client.category === "DIZA" ||
    client.category === "BUSINESS" ||
    client.category === "INDIVIDUAL"
      ? client.category
      : "";

  return {
    category,
    name: client.name,
    companyName: client.companyName,
    email: client.email ?? "",
    phone: client.phone ?? "",
    enabledServices:
      client.enabledServices.length > 0
        ? client.enabledServices
        : [...CLIENT_SERVICE_HREFS],
    status: (Object.values(ClientStatus) as string[]).includes(client.status)
      ? (client.status as ClientStatus)
      : ClientStatus.ACTIVE,
    extraFields: client.extraFields.filter(isClientExtraFieldId),
    addressStreet: client.addressStreet,
    addressUnit: client.addressUnit,
    addressCity: client.addressCity,
    addressState: client.addressState,
    addressZip: client.addressZip,
    feinNumber: client.feinNumber,
    fileNumber: client.fileNumber,
  };
}

const EMPTY_FORM: ClientProfileFormState = {
  category: "",
  name: "",
  companyName: "",
  email: "",
  phone: "",
  enabledServices: [],
  status: ClientStatus.ACTIVE,
  extraFields: [],
  addressStreet: "",
  addressUnit: "",
  addressCity: "",
  addressState: "",
  addressZip: "",
  feinNumber: "",
  fileNumber: "",
};

type AddClientFormProps = {
  mode?: "create" | "edit";
  clientId?: string;
  initial?: ClientProfileFormState;
  embed?: boolean;
  onSuccess: (clientId: string) => void;
  onCancel: () => void;
};

function RequiredMark() {
  return <span className="text-destructive"> *</span>;
}

function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-[13px] font-medium text-ink">{title}</h3>
        {description ? (
          <p className="mt-0.5 text-[12px] leading-snug text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-[12px] text-destructive">{message}</p>;
}

export function AddClientForm({
  mode = "create",
  clientId,
  initial,
  embed = false,
  onSuccess,
  onCancel,
}: AddClientFormProps) {
  const confirm = useConfirm();
  const isEdit = mode === "edit";
  const [form, setForm] = useState<ClientProfileFormState>(initial ?? EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  const showAddress = form.extraFields.includes("address");
  const showFein = form.extraFields.includes("fein");
  const showFileNumber = form.extraFields.includes("fileNumber");

  function update<K extends keyof ClientProfileFormState>(
    key: K,
    value: ClientProfileFormState[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function setCategory(category: "INDIVIDUAL" | "BUSINESS") {
    setForm((current) => ({
      ...current,
      category,
    }));
    setErrors((current) => {
      const next = { ...current };
      delete next.category;
      if (category !== "BUSINESS") delete next.companyName;
      return next;
    });
  }

  function setExtraFields(nextFields: string[]) {
    const extraFields = CLIENT_EXTRA_FIELDS.map((field) => field.id).filter((id) =>
      nextFields.includes(id),
    );
    setForm((current) => ({
      ...current,
      extraFields,
      addressStreet: extraFields.includes("address") ? current.addressStreet : "",
      addressUnit: extraFields.includes("address") ? current.addressUnit : "",
      addressCity: extraFields.includes("address") ? current.addressCity : "",
      addressState: extraFields.includes("address") ? current.addressState : "",
      addressZip: extraFields.includes("address") ? current.addressZip : "",
      feinNumber: extraFields.includes("fein") ? current.feinNumber : "",
      fileNumber: extraFields.includes("fileNumber") ? current.fileNumber : "",
    }));
    setErrors((current) => {
      const next = { ...current };
      delete next.extraFields;
      if (!extraFields.includes("address")) {
        delete next.addressStreet;
        delete next.addressCity;
        delete next.addressState;
        delete next.addressZip;
      }
      if (!extraFields.includes("fein")) delete next.feinNumber;
      if (!extraFields.includes("fileNumber")) delete next.fileNumber;
      return next;
    });
  }

  function validate() {
    const next: Record<string, string> = {};
    if (!form.category) next.category = "Select a client type";
    if (form.category === "BUSINESS" && !form.companyName.trim()) {
      next.companyName = "Company/business name is required";
    }
    if (!form.name.trim()) next.name = "Name of client is required";
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = "Enter a valid email";
    }
    if (form.enabledServices.length === 0) {
      next.enabledServices = "Select at least one service";
    }
    if (showAddress) {
      if (!form.addressCity.trim()) next.addressCity = "City is required";
      if (!isUsStateCode(form.addressState)) next.addressState = "Select a state";
      if (!isUsZipCode(form.addressZip)) {
        next.addressZip = "Enter a 5-digit ZIP or ZIP+4";
      }
    }
    if (showFein && !form.feinNumber.trim()) next.feinNumber = "SSN / EIN is required";
    if (showFileNumber && !form.fileNumber.trim()) {
      next.fileNumber = "File number is required";
    }
    return next;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError(
        nextErrors.enabledServices ||
          nextErrors.category ||
          "Please complete the required fields.",
      );
      return;
    }

    const ok = await confirm({
      action: isEdit ? "update" : "create",
      title: isEdit ? "Save client changes?" : "Create client?",
      description: isEdit
        ? "Contact details and selected services on this profile will be updated."
        : "This client will be added with the services and details you selected.",
    });
    if (!ok) return;

    setLoading(true);
    try {
      const payload = {
        name: form.name.trim(),
        companyName: form.companyName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        status: form.status,
        category: form.category,
        enabledServices: form.enabledServices,
        extraFields: form.extraFields,
        addressStreet: form.addressStreet.trim(),
        addressUnit: form.addressUnit.trim(),
        addressCity: form.addressCity.trim(),
        addressState: form.addressState,
        addressZip: form.addressZip.trim(),
        feinNumber: form.feinNumber.trim(),
        fileNumber: form.fileNumber.trim(),
      };
      const res = await fetch(
        isEdit && clientId ? `/api/clients/${clientId}` : "/api/clients",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setFormError(
          data?.error || (isEdit ? "Could not save client." : "Could not create client."),
        );
        return;
      }

      const saved = (await res.json()) as { id?: string };
      const savedId = saved.id ?? clientId;
      if (!savedId) {
        setFormError("Client was saved, but the profile could not be opened.");
        return;
      }
      invalidatePageCache("clients:");
      onSuccess(savedId);
    } catch {
      setFormError(
        isEdit
          ? "Could not save client. Check your connection and try again."
          : "Could not create client. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  const typeField = (
          <div className="max-w-md space-y-2">
            <Label htmlFor="client-type">
              Client type
              <RequiredMark />
            </Label>
            {form.category === "DIZA" ? (
              <Input id="client-type" value={CLIENT_CATEGORY_LABELS.DIZA} disabled />
            ) : (
              <Select
                value={form.category || undefined}
                onValueChange={(value) =>
                  setCategory(value as "INDIVIDUAL" | "BUSINESS")
                }
              >
                <SelectTrigger id="client-type">
                  <SelectValue placeholder="Select client type" />
                </SelectTrigger>
                <SelectContent>
                  {NEW_CLIENT_TYPES.map((category) => (
                    <SelectItem key={category} value={category}>
                      {CLIENT_CATEGORY_LABELS[category]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <FieldError message={errors.category} />
          </div>
  );

  const formBody = (
        <form onSubmit={handleSubmit} className="space-y-6">
          {typeField}

          {form.category ? (
            <>
              {formError ? (
                <div className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-[13px] text-destructive">
                  {formError}
                </div>
              ) : null}
              <div className="border-t border-border" />

              <FormSection title="Contact">
                <div className="grid gap-4 md:grid-cols-2">
                  {form.category ? (
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="company-name">
                        Company/business name
                        {form.category === "BUSINESS" ? <RequiredMark /> : null}
                      </Label>
                      <Input
                        id="company-name"
                        value={form.companyName}
                        onChange={(e) => update("companyName", e.target.value)}
                        placeholder="Acme LLC"
                      />
                      <FieldError message={errors.companyName} />
                    </div>
                  ) : null}
                  <div className="space-y-2">
                    <Label htmlFor="client-name">
                      Name of client
                      <RequiredMark />
                    </Label>
                    <Input
                      id="client-name"
                      value={form.name}
                      onChange={(e) => update("name", e.target.value)}
                      placeholder="Full name"
                    />
                    <FieldError message={errors.name} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="client-email">Email</Label>
                    <Input
                      id="client-email"
                      type="email"
                      value={form.email}
                      onChange={(e) => update("email", e.target.value)}
                      placeholder="name@example.com"
                    />
                    <FieldError message={errors.email} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="client-phone">Phone</Label>
                    <Input
                      id="client-phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => update("phone", e.target.value)}
                      placeholder="(555) 123-4567"
                    />
                    <FieldError message={errors.phone} />
                  </div>
                </div>
              </FormSection>

              <div className="border-t border-border" />

              <FormSection
                title="Services"
                description="Choose every service this client should have."
              >
                <div className="space-y-2">
                  <div className="grid gap-2 sm:grid-cols-2">
                    {CLIENT_SERVICES.map((service) => {
                      const selected = form.enabledServices.includes(service.href);
                      const Icon = serviceIcons[service.icon];
                      return (
                        <button
                          key={service.href}
                          type="button"
                          aria-pressed={selected}
                          onClick={() =>
                            update(
                              "enabledServices",
                              selected
                                ? form.enabledServices.filter(
                                    (href) => href !== service.href,
                                  )
                                : [...form.enabledServices, service.href],
                            )
                          }
                          className={cn(
                            "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors",
                            selected
                              ? "border-primary bg-brand-soft"
                              : "border-border bg-white hover:bg-slate-50",
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
                              selected
                                ? "bg-primary text-primary-foreground"
                                : "bg-secondary text-primary",
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[13px] font-medium text-ink">
                              {service.label}
                            </span>
                            <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
                              {clientServiceDescription(service, form.category || undefined)}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <FieldError message={errors.enabledServices} />
                </div>
              </FormSection>

              <div className="border-t border-border" />

              <FormSection title="Status">
                <div className="max-w-md space-y-2">
                  <Label>Status</Label>
                  <Select
                    value={form.status}
                    onValueChange={(value) => update("status", value as ClientStatus)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CLIENT_STATUS_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          <ClientStatusDot status={option.value} />
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </FormSection>

              <div className="border-t border-border" />

              <FormSection
                title="Custom fields"
                description="Optional. Address, SSN / EIN, and file number appear on the client page only — not in All Clients."
              >
                <div className="max-w-md space-y-2">
                  <Label>Add custom field</Label>
                  <MultiSelectDropdown
                    options={CLIENT_EXTRA_FIELDS.map((field) => ({
                      value: field.id,
                      label: field.label,
                    }))}
                    value={form.extraFields}
                    onChange={setExtraFields}
                    placeholder="Select fields to add"
                  />
                  {form.extraFields.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {CLIENT_EXTRA_FIELDS.filter((field) =>
                        form.extraFields.includes(field.id),
                      ).map((field) => (
                        <button
                          key={field.id}
                          type="button"
                          className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-[12px] font-medium text-ink hover:bg-hairline"
                          onClick={() =>
                            setExtraFields(
                              form.extraFields.filter((id) => id !== field.id),
                            )
                          }
                          aria-label={`Remove ${field.label}`}
                        >
                          {field.label}
                          <X className="h-3 w-3 text-muted-foreground" />
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                {showAddress || showFein || showFileNumber ? (
                  <div className="grid gap-4 md:grid-cols-2">
                    {showAddress ? (
                      <div className="space-y-4 md:col-span-2">
                        <div className="space-y-2">
                          <Label htmlFor="address-street">
                            Street address
                          </Label>
                          <Input
                            id="address-street"
                            value={form.addressStreet}
                            onChange={(e) => update("addressStreet", e.target.value)}
                            placeholder="123 Main St"
                            autoComplete="street-address"
                          />
                          <FieldError message={errors.addressStreet} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="address-unit">
                            Apt, suite, unit (optional)
                          </Label>
                          <Input
                            id="address-unit"
                            value={form.addressUnit}
                            onChange={(e) => update("addressUnit", e.target.value)}
                            placeholder="Apt 4B"
                            autoComplete="address-line2"
                          />
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          <div className="space-y-2">
                            <Label htmlFor="address-city">
                              City
                              <RequiredMark />
                            </Label>
                            <Input
                              id="address-city"
                              value={form.addressCity}
                              onChange={(e) => update("addressCity", e.target.value)}
                              placeholder="Chicago"
                              autoComplete="address-level2"
                            />
                            <FieldError message={errors.addressCity} />
                          </div>
                          <div className="space-y-2">
                            <Label>
                              State
                              <RequiredMark />
                            </Label>
                            <Select
                              value={form.addressState || undefined}
                              onValueChange={(value) => update("addressState", value)}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Select state" />
                              </SelectTrigger>
                              <SelectContent>
                                {US_STATES.map((state) => (
                                  <SelectItem key={state.value} value={state.value}>
                                    {state.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FieldError message={errors.addressState} />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="address-zip">
                              ZIP
                              <RequiredMark />
                            </Label>
                            <Input
                              id="address-zip"
                              value={form.addressZip}
                              onChange={(e) => update("addressZip", e.target.value)}
                              placeholder="60601"
                              inputMode="numeric"
                              autoComplete="postal-code"
                            />
                            <FieldError message={errors.addressZip} />
                          </div>
                        </div>
                      </div>
                    ) : null}

                    {showFein ? (
                      <div className="space-y-2">
                        <Label htmlFor="fein-number">
                          SSN / EIN
                          <RequiredMark />
                        </Label>
                        <Input
                          id="fein-number"
                          value={form.feinNumber}
                          onChange={(e) => update("feinNumber", e.target.value)}
                          placeholder="XXX-XX-XXXX or 12-3456789"
                        />
                        <FieldError message={errors.feinNumber} />
                      </div>
                    ) : null}

                    {showFileNumber ? (
                      <div className="space-y-2">
                        <Label htmlFor="file-number">
                          File number
                          <RequiredMark />
                        </Label>
                        <Input
                          id="file-number"
                          value={form.fileNumber}
                          onChange={(e) => update("fileNumber", e.target.value)}
                        />
                        <FieldError message={errors.fileNumber} />
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </FormSection>

              {formError ? (
                <p className="text-[13px] text-destructive">{formError}</p>
              ) : null}

              <div className="flex flex-wrap gap-2 border-t border-border pt-5">
                <Button type="submit" disabled={loading}>
                  {loading ? "Saving..." : isEdit ? "Save changes" : "Create Client"}
                </Button>
                <Button type="button" variant="outline" onClick={onCancel}>
                  Cancel
                </Button>
              </div>
            </>
          ) : null}
        </form>
  );

  if (embed) return formBody;

  return (
    <Card>
      <CardHeader className="border-b border-border">
        <CardTitle>{isEdit ? "Edit client" : "Client profile"}</CardTitle>
        <CardDescription>
          {isEdit
            ? "Update contact details, services, and optional fields for this client."
            : "Start with client type. Additional fields appear after you choose Individual or Business."}
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-5">{formBody}</CardContent>
    </Card>
  );
}
