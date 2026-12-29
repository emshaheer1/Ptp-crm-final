"use client";

import { ClientCategory } from "@prisma/client";
import { formatDistanceToNow } from "date-fns";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  ClipboardList,
  Landmark,
  Pencil,
  Receipt,
  User,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AddClientForm, clientToFormState } from "@/components/clients/AddClientForm";
import { ClientProfileDocuments } from "@/components/clients/ClientProfileDocuments";
import { ClientProfileNotes } from "@/components/clients/ClientProfileNotes";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { StaffAvatar } from "@/components/ui/staff-avatar";
import { activityFeedHeadline, activityRoleLabel } from "@/lib/activity-log-display";
import type {
  ClientActivityItem,
  ClientDeadlineItem,
  ClientDocumentItem,
  ClientNoteItem,
  ClientTaskItem,
} from "@/lib/client-profile-board";
import {
  CLIENT_CATEGORY_LABELS,
  CLIENT_CATEGORY_PATH,
  CLIENT_CATEGORY_PLURAL,
  clientCategoryClassName,
} from "@/lib/client-categories";
import { clientHasExtraField } from "@/lib/client-extra-fields";
import {
  clientServiceDescription,
  getClientServiceHref,
  getEnabledClientServices,
} from "@/lib/client-services";
import { ClientStatusDot } from "@/components/clients/ClientStatusDot";
import { clientStatusLabel } from "@/lib/client-status";
import { notifyNavigationStart } from "@/lib/navigation-events";
import { prefetchClientModule } from "@/lib/prefetch-routes";
import { formatUsAddress } from "@/lib/us-address";
import {
  displayOrDash,
  formatTableEmail,
  formatTableName,
  formatTablePhone,
  toTitleCase,
} from "@/lib/display-text";

function profileStatusClass(status: string) {
  if (status === "Overdue") return "client-board-pill client-board-pill-overdue";
  if (status === "Due soon" || status === "PENDING") return "client-board-pill client-board-pill-soon";
  if (status === "Filed" || status === "COMPLETED") return "client-board-pill client-board-pill-done";
  return "client-board-pill client-board-pill-later";
}

function BoardHead({ title, note }: { title: string; note: string }) {
  return (
    <div className="client-board-head">
      <div className="min-w-0">
        <h2 className="client-board-title">{title}</h2>
        <p className="client-board-note">{note}</p>
      </div>
    </div>
  );
}

const serviceIcons = {
  book: BookOpen,
  receipt: Receipt,
  briefcase: Briefcase,
  landmark: Landmark,
  file: ClipboardList,
};

type ClientProfileProps = {
  canEdit?: boolean;
  canModerateNotes?: boolean;
  currentUserId?: string;
  activity: ClientActivityItem[];
  documents: ClientDocumentItem[];
  notes: ClientNoteItem[];
  deadlines: ClientDeadlineItem[];
  tasks: ClientTaskItem[];
  client: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    category: ClientCategory;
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
  };
};

export function ClientProfile({
  client,
  canEdit = false,
  canModerateNotes = false,
  currentUserId = "",
  activity,
  documents,
  notes,
  deadlines,
  tasks,
}: ClientProfileProps) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const services = getEnabledClientServices(client.enabledServices);
  const address = formatUsAddress({
    street: toTitleCase(client.addressStreet),
    unit: toTitleCase(client.addressUnit),
    city: toTitleCase(client.addressCity),
    state: client.addressState,
    zip: client.addressZip,
  });
  const HeaderIcon =
    client.category === ClientCategory.INDIVIDUAL ? User : Building2;
  const businessName = client.companyName ? formatTableName(client.companyName) : "";

  const showAddress = clientHasExtraField(client.extraFields, "address") || Boolean(address);
  const showFein = clientHasExtraField(client.extraFields, "fein") || Boolean(client.feinNumber.trim());
  const showFileNumber =
    clientHasExtraField(client.extraFields, "fileNumber") || Boolean(client.fileNumber.trim());

  const details: {
    label: string;
    value: string;
    wide?: boolean;
    pill?: boolean;
    status?: boolean;
  }[] = [
    { label: "Company", value: displayOrDash(businessName) },
    { label: "Email", value: displayOrDash(formatTableEmail(client.email)) },
    { label: "Phone", value: displayOrDash(formatTablePhone(client.phone)) },
    { label: "Type", value: CLIENT_CATEGORY_LABELS[client.category], pill: true },
    { label: "Status", value: clientStatusLabel(client.status), status: true },
  ];

  if (showAddress) {
    details.push({ label: "Address", value: address || "—", wide: true });
  }
  if (showFein) {
    details.push({ label: "SSN / EIN", value: client.feinNumber || "—" });
  }
  if (showFileNumber) {
    details.push({ label: "File number", value: client.fileNumber || "—" });
  }

  return (
    <div className="space-y-4">
      <BackLink href={CLIENT_CATEGORY_PATH[client.category]}>
        Back to {CLIENT_CATEGORY_PLURAL[client.category]}
      </BackLink>

      <section className="client-board">
        <div className="client-board-hero">
          <div className="client-board-identity">
            <div className="client-board-mark" aria-hidden>
              <HeaderIcon className="h-5 w-5" />
            </div>
            <div className="client-board-heading">
              <p className="client-board-kicker">{CLIENT_CATEGORY_LABELS[client.category]}</p>
              <h1 className="client-board-name">{formatTableName(client.name)}</h1>
              <div className="client-board-meta">
                <p className="client-board-business">{businessName || "No business name"}</p>
                <ClientStatusDot status={client.status} className="client-board-status" />
              </div>
            </div>
          </div>
          {canEdit && !editing ? (
            <Button type="button" size="sm" className="client-board-edit shrink-0" onClick={() => setEditing(true)}>
              <Pencil className="h-3.5 w-3.5" />
              Edit client
            </Button>
          ) : null}
        </div>
        {!editing ? (
          <dl className="client-board-grid">
            {details.map((item) => (
              <div
                key={item.label}
                className={item.wide ? "client-board-cell client-board-cell-wide" : "client-board-cell"}
              >
                <dt className="client-board-label">{item.label}</dt>
                <dd className="client-board-value">
                  {item.status ? (
                    <ClientStatusDot status={client.status} />
                  ) : item.pill ? (
                    <span className={clientCategoryClassName(client.category)}>{item.value}</span>
                  ) : (
                    item.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
      </section>

      {editing ? (
        <AddClientForm
          key={`${client.id}-${client.name}-${client.enabledServices.join(",")}`}
          mode="edit"
          clientId={client.id}
          initial={clientToFormState(client)}
          onSuccess={() => {
            setEditing(false);
            router.refresh();
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
      <>
      <section className="client-board">
        <BoardHead
          title="Services"
          note={`Open a service for ${formatTableName(client.name)}`}
        />
        <div className="client-board-body">
          {services.length === 0 ? (
            <p className="client-board-empty">No services selected for this client.</p>
          ) : (
            <div className="client-board-services">
              {services.map((service) => {
                const Icon = serviceIcons[service.icon];
                const href = getClientServiceHref(client.id, service, client.category);
                return (
                  <Link
                    key={service.href}
                    href={href}
                    prefetch
                    onMouseEnter={() =>
                      prefetchClientModule(client.id, service.href, client.category, client.companyName)
                    }
                    onFocus={() =>
                      prefetchClientModule(client.id, service.href, client.category, client.companyName)
                    }
                    onClick={() => notifyNavigationStart(href)}
                    className="client-service-link group"
                  >
                    <span className="client-service-icon" aria-hidden>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="client-service-label">{service.label}</span>
                      <span className="client-service-copy">
                        {clientServiceDescription(service, client.category)}
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#98a2b3]" />
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <div className="client-board-pair">
        <section className="client-board">
          <BoardHead title="Deadlines" note="Due dates saved for this client" />
          <div className="client-board-body">
            {deadlines.length === 0 ? (
              <p className="client-board-empty">No deadlines for this client yet.</p>
            ) : (
              <ul className="client-board-scroll">
                {deadlines.map((item) => (
                  <li key={item.id} className="client-board-item">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="client-board-item-title">{item.kind}</p>
                        {item.detail ? <p className="client-board-item-copy">{item.detail}</p> : null}
                        <p className="client-board-item-meta">{item.dueLabel}</p>
                      </div>
                      <span className={profileStatusClass(item.status)}>{item.status}</span>
                    </div>
                    {item.href ? (
                      <Link
                        href={item.href}
                        className="client-board-open"
                        onClick={() => notifyNavigationStart(item.href!)}
                      >
                        Open
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="client-board">
          <BoardHead title="Tasks" note="Assigned by admin, manager, or employee" />
          <div className="client-board-body">
            {tasks.length === 0 ? (
              <p className="client-board-empty">No tasks assigned for this client yet.</p>
            ) : (
              <ul className="client-board-scroll">
                {tasks.map((task) => (
                  <li key={task.id} className="client-board-item">
                    <div className="flex items-start justify-between gap-3">
                      <p className="client-board-item-title">{task.title}</p>
                      <span className={profileStatusClass(task.status)}>
                        {task.status === "COMPLETED" ? "Completed" : "Pending"}
                      </span>
                    </div>
                    {task.description ? <p className="client-board-item-copy">{task.description}</p> : null}
                    <p className="client-board-item-meta">
                      Assigned to {task.assigneeName} · {activityRoleLabel(task.assigneeRole)}
                    </p>
                    <p className="client-board-item-meta">
                      By {task.assignedByName} · {activityRoleLabel(task.assignedByRole)} · {task.dueLabel}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <section className="client-board">
        <BoardHead title="Notes" note="Saved by admin, manager, and employee" />
        <div className="client-board-body">
          <ClientProfileNotes
            clientId={client.id}
            notes={notes}
            canEdit={canEdit}
            canModerate={canModerateNotes}
            currentUserId={currentUserId}
          />
        </div>
      </section>

      <div className="client-board-pair">
        <section className="client-board">
          <BoardHead title="Documents" note="PDF files saved on this client" />
          <div className="client-board-body">
            <ClientProfileDocuments clientId={client.id} documents={documents} canEdit={canEdit} />
          </div>
        </section>

        <section className="client-board">
          <BoardHead title="Recent activity" note="Work by admin, manager, and employee" />
          <div className="client-board-body">
            {activity.length === 0 ? (
              <p className="client-board-empty">No work recorded for this client yet.</p>
            ) : (
              <ul className="client-board-scroll">
                {activity.map((item) => (
                  <li key={item.id} className="client-board-item">
                    <div className="flex gap-2.5">
                      <StaffAvatar name={item.userName} username={item.userEmail} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="client-board-item-title">{activityFeedHeadline(item)}</p>
                        <p className="client-board-item-copy">{item.entityLabel?.trim() || item.description}</p>
                        <p className="client-board-item-meta">
                          {activityRoleLabel(item.userRole)} ·{" "}
                          {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
      </>
      )}
    </div>
  );
}
