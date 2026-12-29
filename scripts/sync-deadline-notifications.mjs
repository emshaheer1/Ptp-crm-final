import { PrismaClient } from "@prisma/client";
import { syncDeadlineNotifications } from "../lib/notification-sync.ts";

const prisma = new PrismaClient();

await syncDeadlineNotifications();
const count = await prisma.notification.count({
  where: {
    type: {
      in: [
        "TAX_DEADLINE",
        "BOOKKEEPING_DEADLINE",
        "SALES_TAX_DEADLINE",
        "PAYROLL_DEADLINE",
        "PAYROLL_TAX_DEADLINE",
      ],
    },
  },
});
console.log(`Synced deadline notifications (${count} total in database).`);
await prisma.$disconnect();
