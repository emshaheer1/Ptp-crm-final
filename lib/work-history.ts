import {
  ActivityAction,
  WorkHistoryActionType,
  type Prisma,
} from "@prisma/client";
import { ACTIVITY_MODULES } from "@/lib/activity-log-display";
import { prisma } from "@/lib/prisma";
import { resolveSessionUserId } from "@/lib/session-user";

export type WorkHistoryUser = {
  id: string;
  username?: string | null;
};

export type WorkHistoryInput = {
  actionType: WorkHistoryActionType;
  actionDescription: string;
  entityType?: string | null;
  entityId?: string | null;
  entityName?: string | null;
  entityPath?: string | null;
  metadata?: Prisma.InputJsonValue | null;
};

export type ActivityWorkHistoryOverride = {
  skip?: boolean;
  actionType?: WorkHistoryActionType;
  actionDescription?: string;
  metadata?: Prisma.InputJsonValue | null;
};

function entityTypeFromModule(module: string) {
  switch (module) {
    case ACTIVITY_MODULES.CLIENTS:
      return "client";
    case ACTIVITY_MODULES.CLIENT_RECORDS:
      return "record";
    case ACTIVITY_MODULES.TASKS:
      return "task";
    default:
      return module.toLowerCase().replace(/\s+/g, "-");
  }
}

export function workHistoryFromActivity(data: {
  action: ActivityAction;
  module: string;
  description: string;
  entityId?: string | null;
  entityLabel?: string | null;
  entityPath?: string | null;
  workHistory?: ActivityWorkHistoryOverride;
}): WorkHistoryInput | null {
  if (data.workHistory?.skip) return null;
  if (data.action === ActivityAction.SEEN) return null;

  const entityName = data.entityLabel?.trim() || null;
  const entityType = entityTypeFromModule(data.module);
  const base = {
    entityType,
    entityId: data.entityId ?? null,
    entityName,
    entityPath: data.entityPath ?? null,
    metadata: data.workHistory?.metadata ?? null,
  };

  if (data.workHistory?.actionType) {
    return {
      ...base,
      actionType: data.workHistory.actionType,
      actionDescription:
        data.workHistory.actionDescription ??
        defaultDescription(data.workHistory.actionType, data.module),
    };
  }

  if (data.action === ActivityAction.CREATE) {
    if (data.module === ACTIVITY_MODULES.CLIENTS) {
      return { ...base, actionType: WorkHistoryActionType.CREATED, actionDescription: "Added a new client" };
    }
    if (data.module === ACTIVITY_MODULES.TASKS) {
      return { ...base, actionType: WorkHistoryActionType.CREATED, actionDescription: "Created assigned task" };
    }
    return { ...base, actionType: WorkHistoryActionType.CREATED, actionDescription: "Added a new record" };
  }

  if (data.action === ActivityAction.UPDATE) {
    if (data.module === ACTIVITY_MODULES.CLIENTS) {
      return { ...base, actionType: WorkHistoryActionType.UPDATED, actionDescription: "Updated client information" };
    }
    if (
      data.module === ACTIVITY_MODULES.TASKS &&
      /status to COMPLETED/i.test(data.description)
    ) {
      return { ...base, actionType: WorkHistoryActionType.OTHER, actionDescription: "Completed task" };
    }
    return { ...base, actionType: WorkHistoryActionType.UPDATED, actionDescription: "Updated record" };
  }

  if (data.action === ActivityAction.DELETE) {
    if (data.module === ACTIVITY_MODULES.CLIENTS) {
      return { ...base, actionType: WorkHistoryActionType.DELETED, actionDescription: "Deleted client" };
    }
    return { ...base, actionType: WorkHistoryActionType.DELETED, actionDescription: "Deleted record" };
  }

  return null;
}

function defaultDescription(type: WorkHistoryActionType, module: string) {
  if (type === WorkHistoryActionType.STATUS_CHANGED) return "Changed client status";
  if (type === WorkHistoryActionType.NOTES) return "Added a note";
  if (type === WorkHistoryActionType.CREATED && module === ACTIVITY_MODULES.CLIENTS) {
    return "Added a new client";
  }
  return "Recorded CRM activity";
}

export async function logWorkHistory(user: WorkHistoryUser, data: WorkHistoryInput) {
  try {
    const userId = await resolveSessionUserId(user);
    if (!userId) return;

    await prisma.workHistoryEntry.create({
      data: {
        userId,
        actionType: data.actionType,
        actionDescription: data.actionDescription,
        entityType: data.entityType ?? null,
        entityId: data.entityId ?? null,
        entityName: data.entityName ?? null,
        entityPath: data.entityPath ?? null,
        metadata: data.metadata ?? undefined,
      },
    });
  } catch (error) {
    console.error("Failed to log work history:", error);
  }
}
