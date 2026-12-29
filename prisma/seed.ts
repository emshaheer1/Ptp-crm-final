import {
  BookkeepingSchedule,
  ClientCategory,
  ClientStatus,
  FilingStatus,
  NotificationType,
  PaySchedule,
  PayrollStatus,
  Role,
  TaskStatus,
  TaxDeadlineStatus,
} from "@prisma/client";
import { hashPassword } from "@/lib/password-policy";
import { addDays } from "date-fns";
import { prisma } from "@/lib/prisma";
import { CRM_USERS } from "@/lib/crm-users";
import workLogSeed from "./data/additional-work-log.json";
import taxTrackerSeed from "./data/tax-tracker.json";
import franchiseTaxTrackerSeed from "./data/franchise-tax-tracker.json";
import annualReportTrackerSeed from "./data/annual-report-tracker.json";
import ptoSheetSeed from "./data/pto-sheet.json";

const DEFAULT_PASSWORD = "password123";

/** prisma/seed.ts can see a stale PrismaClient type; the delegate exists at runtime. */
const annualReportTracker = (
  prisma as unknown as {
    annualReportTrackerRecord: {
      deleteMany: () => Promise<{ count: number }>;
      createMany: (args: { data: unknown[] }) => Promise<{ count: number }>;
    };
  }
).annualReportTrackerRecord;

async function main() {
  await prisma.activityLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.additionalWorkLog.deleteMany();
  await prisma.taxTrackerRecord.deleteMany();
  await prisma.franchiseTaxTrackerRecord.deleteMany();
  await annualReportTracker.deleteMany();
  await prisma.ptoEntry.deleteMany();
  await prisma.ptoStaffBlock.deleteMany();
  await prisma.task.deleteMany();
  await prisma.taxReturn.deleteMany();
  await prisma.taxDeadline.deleteMany();
  await prisma.payrollRecord.deleteMany();
  await prisma.payrollTaxRecord.deleteMany(); 
  await prisma.salesTaxRecord.deleteMany();
  await prisma.bookkeepingEntry.deleteMany();
  await prisma.bookkeepingCalendarMark.deleteMany();
  await prisma.clientRecord.deleteMany();
  await prisma.loginSession.deleteMany();
  await prisma.client.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await hashPassword(DEFAULT_PASSWORD);

  const users = CRM_USERS;

  const createdUsers = await Promise.all(
    users.map((user) =>
      prisma.user.create({
        data: {
          username: user.username,
          passwordHash,
          firstName: user.firstName,
          role: user.role,
        },
      })
    )
  );

  const admin = createdUsers.find((u) => u.role === Role.ADMIN)!;
  const manager = createdUsers.find((u) => u.role === Role.MANAGER)!;
  const employees = createdUsers.filter((u) => u.role === Role.EMPLOYEE);

  const clients = await Promise.all([
    prisma.client.create({
      data: {
        name: "Acme Corporation",
        email: "contact@acme.com",
        phone: "555-0101",
        status: ClientStatus.ACTIVE,
        category: ClientCategory.BUSINESS,
      },
    }),
    prisma.client.create({
      data: {
        name: "Bright Retail LLC",
        email: "info@brightretail.com",
        phone: "555-0102",
        status: ClientStatus.ACTIVE,
        category: ClientCategory.BUSINESS,
      },
    }),
    prisma.client.create({
      data: {
        name: "Summit Consulting",
        email: "hello@summit.com",
        phone: "555-0103",
        status: ClientStatus.ACTIVE,
        category: ClientCategory.INDIVIDUAL,
      },
    }),
    prisma.client.create({
      data: {
        name: "Harbor Foods Inc",
        email: "admin@harborfoods.com",
        phone: "555-0104",
        status: ClientStatus.PROSPECT,
        category: ClientCategory.DIZA,
      },
    }),
  ]);

  for (const client of clients) {
    await prisma.clientRecord.create({
      data: {
        clientId: client.id,
        title: "Primary Contact Record",
        contactName: "Account Manager",
        contactEmail: client.email,
        contactPhone: client.phone,
        notes: "Initial client onboarding record.",
        filingStatus: FilingStatus.IN_PROGRESS,
        documentRef: "DOC-001",
      },
    });

    await prisma.bookkeepingEntry.create({
      data: {
        clientId: client.id,
        period: "Q1 2026",
        revenue: 125000,
        expenses: 82000,
        dueDate: addDays(new Date(), client.name.includes("Acme") ? 4 : 20),
        reconciliationStatus: FilingStatus.IN_PROGRESS,
        notes: "Quarterly bookkeeping in progress.",
      },
    });

    await prisma.salesTaxRecord.create({
      data: {
        clientId: client.id,
        clientName: client.name,
        schedule: client.name.includes("Retail")
          ? BookkeepingSchedule.QUARTERLY
          : BookkeepingSchedule.MONTHLY,
        dueDate: addDays(new Date(), client.name.includes("Retail") ? 6 : 18),
        st1: 4200,
        villageTax: 850,
        foodBeverageTax: client.name.includes("Retail") ? 1200 : 0,
        restaurantTax: client.name.includes("Acme") ? 640 : 0,
        softDrinkTax: client.name.includes("Retail") ? 320 : 0,
      },
    });

    await prisma.payrollRecord.create({
      data: {
        clientId: client.id,
        paySchedule: client.name.includes("Acme") ? PaySchedule.BI_WEEKLY : PaySchedule.MONTHLY,
        dueDate: addDays(new Date(), client.name.includes("Acme") ? 7 : 15),
        description: "Monthly payroll processing and compliance review",
        status: client.name.includes("Retail") ? PayrollStatus.OVERDUE : PayrollStatus.NOT_STARTED,
      },
    });

    await prisma.payrollTaxRecord.create({
      data: {
        clientId: client.id,
        paySchedule: client.name.includes("Acme") ? PaySchedule.QUARTERLY : PaySchedule.MONTHLY,
        dueDate: addDays(new Date(), client.name.includes("Acme") ? 8 : 22),
        description: "Quarterly payroll tax filing",
        status: client.name.includes("Acme") ? PayrollStatus.NOT_STARTED : PayrollStatus.NOT_STARTED,
        taxWithdrawalDate: addDays(new Date(), client.name.includes("Acme") ? 5 : 18),
        ilWithholding: client.name.includes("Acme") ? 1250 : 680,
        federal941944943: client.name.includes("Retail") ? 2450.5 : 1820.75,
      },
    });

    const deadline = await prisma.taxDeadline.create({
      data: {
        clientId: client.id,
        taxType: client.name.includes("Retail") ? "Sales Tax" : "Income Tax",
        dueDate: addDays(new Date(), client.name.includes("Acme") ? 5 : 25),
        status: client.name.includes("Acme")
          ? TaxDeadlineStatus.DUE_SOON
          : TaxDeadlineStatus.UPCOMING,
      },
    });

    await prisma.taxReturn.create({
      data: {
        clientId: client.id,
        taxYear: "2025",
        returnType: "Corporate",
        filingStatus: FilingStatus.IN_PROGRESS,
        deadlineId: deadline.id,
      },
    });
  }

  const calendarYear = new Date().getFullYear();
  await prisma.bookkeepingCalendarMark.createMany({
    data: [
      { clientId: clients[0].id, year: calendarYear, month: 1, completed: true },
      { clientId: clients[0].id, year: calendarYear, month: 2, completed: true },
      { clientId: clients[0].id, year: calendarYear, month: 3, completed: true },
      { clientId: clients[1].id, year: calendarYear, month: 1, completed: true },
      { clientId: clients[1].id, year: calendarYear, month: 2, completed: true },
    ],
  });

  const task1 = await prisma.task.create({
    data: {
      title: "Complete Q1 bookkeeping for Acme Corporation",
      description: "Reconcile all accounts and prepare summary report.",
      assigneeId: employees[0].id,
      createdById: manager.id,
      clientId: clients[0].id,
      dueDate: addDays(new Date(), 7),
      status: TaskStatus.PENDING,
    },
  });

  const task2 = await prisma.task.create({
    data: {
      title: "File sales tax return for Bright Retail",
      description: "Prepare and file Q1 sales tax return.",
      assigneeId: employees[1].id,
      createdById: admin.id,
      clientId: clients[1].id,
      dueDate: addDays(new Date(), 3),
      status: TaskStatus.PENDING,
    },
  });

  const task3 = await prisma.task.create({
    data: {
      title: "Review payroll compliance for Summit Consulting",
      description: "Verify March payroll filings are complete.",
      assigneeId: employees[2].id,
      createdById: manager.id,
      clientId: clients[2].id,
      dueDate: addDays(new Date(), 10),
      status: TaskStatus.PENDING,
    },
  });

  const adminUser = createdUsers.find((u) => u.role === Role.ADMIN)!;

  for (const task of [task1, task2, task3]) {
    const assigner =
      task.createdById === adminUser.id
        ? adminUser
        : createdUsers.find((u) => u.id === task.createdById)!;
    const assignee = createdUsers.find((u) => u.id === task.assigneeId)!;

    await prisma.notification.create({
      data: {
        userId: task.assigneeId,
        type: NotificationType.TASK_ASSIGNED,
        title: "New task assigned",
        message: `${assigner.firstName} assigned you: ${task.title}`,
        taskId: task.id,
      },
    });

    await prisma.notification.create({
      data: {
        userId: adminUser.id,
        type: NotificationType.TASK_ASSIGNED_ALERT,
        title: "Task assigned to employee",
        message: `${assigner.firstName} (${assigner.role.toLowerCase()}) assigned "${task.title}" to ${assignee.firstName}`,
        taskId: task.id,
      },
    });
  }

  const clientByName = new Map(
    clients.map((client) => [client.name.toLowerCase(), client.id])
  );

  const workLogOrderByYear = new Map<number, number>();
  await prisma.additionalWorkLog.createMany({
    data: workLogSeed.map((row) => {
      const yearMatch = row.workDate.trim().match(/(?:^|\D)(\d{4})\s*$/);
      const year = yearMatch ? Number(yearMatch[1]) : 2026;
      const sortOrder = (workLogOrderByYear.get(year) ?? 0) + 1;
      workLogOrderByYear.set(year, sortOrder);

      return {
        year,
        sortOrder,
        workDate: row.workDate,
        personnel: row.personnel,
        clientName: row.clientName,
        clientId: clientByName.get(row.clientName.toLowerCase()) ?? null,
        descriptionOfWork: row.descriptionOfWork,
        amountPaidByPta: row.amountPaidByPta,
        billingStatus: row.billingStatus,
        invoiceStatus: row.invoiceStatus,
        invoiceAmountPta: row.invoiceAmountPta,
        remarks: row.remarks,
      };
    }),
  });

  console.log(`Seeded ${workLogSeed.length} additional work log records.`);

  const taxTrackerOrderByYear = new Map<number, number>();
  await prisma.taxTrackerRecord.createMany({
    data: taxTrackerSeed.map((row) => {
      const recordDate = row.recordDate ?? "";
      const yearMatch = recordDate.trim().match(/(?:^|\D)(\d{2}|\d{4})\s*$/);
      const matchedYear = yearMatch
        ? yearMatch[1].length === 2
          ? 2000 + Number(yearMatch[1])
          : Number(yearMatch[1])
        : 2026;
      const year = matchedYear >= 2023 && matchedYear <= 2030 ? matchedYear : 2026;
      const sortOrder = (taxTrackerOrderByYear.get(year) ?? 0) + 1;
      taxTrackerOrderByYear.set(year, sortOrder);

      return {
        year,
        sortOrder,
        efileDateUsama: row.efileDateUsama ?? "",
        efileStatus: row.efileStatus ?? "",
        recordDate,
        clientName: row.clientName ?? "",
        clientId: clientByName.get((row.clientName ?? "").toLowerCase()) ?? null,
        taxForm: row.taxForm ?? "",
        extension: row.extension ?? "",
        locationLink: row.locationLink ?? "",
        dataEnteredInSoftware: row.dataEnteredInSoftware ?? "",
        enteredBy: row.enteredBy ?? "",
        tr2025Status: row.tr2025Status ?? "",
        notesByPreparer: row.notesByPreparer ?? "",
        invoiceAmount: row.invoiceAmount ?? "",
        readyForReview: row.readyForReview ?? "",
        notesByReviewer: row.notesByReviewer ?? "",
        dateOfReview: row.dateOfReview ?? "",
        paymentReceived: row.paymentReceived ?? "",
        returnCompleted: row.returnCompleted ?? "",
        form8879Signed: row.form8879Signed ?? "",
        efilled: row.efilled ?? "",
      };
    }),
  });

  console.log(`Seeded ${taxTrackerSeed.length} tax tracker records.`);

  await prisma.franchiseTaxTrackerRecord.createMany({
    data: franchiseTaxTrackerSeed.map((row) => ({
      year: 2026,
      sortOrder: row.sortOrder,
      companyName: row.companyName ?? "",
      clientId: clientByName.get((row.companyName ?? "").toLowerCase()) ?? null,
      status: row.status ?? "",
      extension: row.extension ?? "",
      taxpayerNum: row.taxpayerNum ?? "",
      webfileNumber: row.webfileNumber ?? "",
      accountStatus: row.accountStatus ?? "",
      filingStatus: row.filingStatus ?? "",
      payment: row.payment ?? "",
      comments: row.comments ?? "",
      additionalNotes: row.additionalNotes ?? "",
    })),
  });

  console.log(`Seeded ${franchiseTaxTrackerSeed.length} franchise tax tracker records.`);

  await annualReportTracker.createMany({
    data: annualReportTrackerSeed.map((row) => ({
      year: 2026,
      sortOrder: row.sortOrder,
      companyName: row.companyName ?? "",
      clientId: clientByName.get((row.companyName ?? "").toLowerCase()) ?? null,
      owner: row.owner ?? "",
      fileNumber: row.fileNumber ?? "",
      incorporationDate: row.incorporationDate ?? "",
      lastFiled: row.lastFiled ?? "",
      state: row.state ?? "",
      registerAgent: row.registerAgent ?? "",
      dueDate: row.dueDate ?? "",
      notes: row.notes ?? "",
    })),
  });

  console.log(`Seeded ${annualReportTrackerSeed.length} annual report tracker records.`);

  let ptoBlockCount = 0;
  let ptoEntryCount = 0;
  for (const [yearKey, blocks] of Object.entries(ptoSheetSeed.years)) {
    const year = Number(yearKey);
    for (const block of blocks) {
      // JSON seed blocks may not be strongly typed; cast to avoid Prisma TS rejecting fields
      // if the generated client types are momentarily out-of-sync.
      const staffBlockData: any = {
        year,
        sortOrder: block.sortOrder,
        staffName: block.staffName,
        effectiveDate: block.effectiveDate ?? "",
        totalHoursMax: block.totalHoursMax ?? "56",
        totalApplied: block.totalApplied ?? "0",
        remaining: block.remaining ?? "56",
        entries: {
          create: (block.entries ?? []).map((entry) => ({
            sortOrder: entry.sortOrder,
            ptoDate: entry.ptoDate ?? "",
            hours: entry.hours ?? "",
            approvedBy: entry.approvedBy ?? "",
            reason:
              entry.reason ?? (entry as { notes?: string }).notes ?? "",
          })),
        },
      };

      await prisma.ptoStaffBlock.create({
        data: {
          ...staffBlockData,
          employeeEmail:
            (block as { employeeEmail?: string }).employeeEmail ?? "",
        },
      });
      ptoBlockCount += 1;
      ptoEntryCount += block.entries?.length ?? 0;
    }
  }

  console.log(`Seeded ${ptoBlockCount} PTO staff blocks (${ptoEntryCount} entries).`);

  console.log("Seed completed.");
  console.log(`Default password for all users: ${DEFAULT_PASSWORD}`);
  console.log("Users:");
  users.forEach((u) => console.log(`  - ${u.username} (${u.role})`));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
