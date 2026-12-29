import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function patch(file, replacements) {
  const full = path.join(root, file);
  let content = fs.readFileSync(full, "utf8");
  if (!content.includes('activity-log-routes')) {
    content = content.replace(
      'import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";',
      'import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";\nimport { activityPaths } from "@/lib/activity-log-routes";'
    );
  }
  for (const [from, to] of replacements) {
    content = content.replaceAll(from, to);
  }
  fs.writeFileSync(full, content);
  console.log("patched", file);
}

patch("app/api/tasks/route.ts", [
  [
    "entityLabel: task.title,\n  });",
    "entityLabel: task.title,\n    entityPath: activityPaths.tasks(),\n  });",
  ],
]);

patch("app/api/users/route.ts", [
  [
    "entityLabel: user.email,\n  });",
    "entityLabel: user.email,\n    entityPath: activityPaths.users(),\n  });",
  ],
]);

patch("app/api/sales-tax/records/route.ts", [
  [
    "entityLabel: record.clientName,\n  });",
    "entityLabel: record.clientName,\n    entityPath: activityPaths.salesTaxGlobal(),\n  });",
  ],
  [
    "entityLabel: existing.clientName,\n  });",
    "entityLabel: existing.clientName,\n    entityPath: activityPaths.salesTaxGlobal(),\n  });",
  ],
]);

patch("app/api/bookkeeping/records/route.ts", [
  [
    "entityLabel: record.clientName,\n  });",
    "entityLabel: record.clientName,\n    entityPath: activityPaths.bookkeepingRecords(),\n  });",
  ],
  [
    "entityLabel: existing.clientName,\n  });",
    "entityLabel: existing.clientName,\n    entityPath: activityPaths.bookkeepingRecords(),\n  });",
  ],
]);

patch("app/api/bookkeeping/calendar/route.ts", [
  [
    "entityLabel: client?.name,\n  });",
    "entityLabel: client?.name,\n    entityPath: activityPaths.bookkeepingCalendar(),\n  });",
  ],
]);

patch("app/api/tax-deadlines/route.ts", [
  [
    "entityLabel: deadline.client.name,\n  });",
    "entityLabel: deadline.client.name,\n    entityPath: activityPaths.taxDeadlines(deadline.clientId),\n  });",
  ],
  [
    "entityLabel: existing.client.name,\n  });",
    "entityLabel: existing.client.name,\n    entityPath: activityPaths.taxDeadlines(existing.clientId),\n  });",
  ],
]);

const clientScoped = [
  ["app/api/clients/[clientId]/bookkeeping/route.ts", "bookkeepingEntries"],
  ["app/api/clients/[clientId]/sales-tax/route.ts", "salesTaxClient"],
  ["app/api/clients/[clientId]/payroll/route.ts", "payroll"],
  ["app/api/clients/[clientId]/payroll-tax/route.ts", "payrollTax"],
  ["app/api/clients/[clientId]/tax-returns/route.ts", "taxReturns"],
];

for (const [file, fn] of clientScoped) {
  const full = path.join(root, file);
  let content = fs.readFileSync(full, "utf8");
  if (!content.includes("activity-log-routes")) {
    content = content.replace(
      'import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";',
      'import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";\nimport { activityPaths } from "@/lib/activity-log-routes";'
    );
  }
  content = content.replaceAll(
    "entityLabel: client?.name,\n  });",
    `entityLabel: client?.name,\n    entityPath: activityPaths.${fn}(clientId),\n  });`
  );
  content = content.replaceAll(
    "entityLabel: existing.client.name,\n  });",
    `entityLabel: existing.client.name,\n    entityPath: activityPaths.${fn}(existing.clientId),\n  });`
  );
  content = content.replaceAll(
    "entityLabel: record.clientName,\n  });",
    `entityLabel: record.clientName,\n    entityPath: activityPaths.${fn}(clientId),\n  });`
  );
  content = content.replaceAll(
    "entityLabel: existing.clientName,\n  });",
    `entityLabel: existing.clientName,\n    entityPath: activityPaths.${fn}(existing.clientId),\n  });`
  );
  fs.writeFileSync(full, content);
  console.log("patched", file);
}
