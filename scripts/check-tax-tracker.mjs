import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const count = await prisma.taxTrackerRecord.count();
  const withExt = await prisma.taxTrackerRecord.count({
    where: { NOT: { extension: "" } },
  });
  const one = await prisma.taxTrackerRecord.findFirst({
    where: { clientName: "Aashmd PLLC" },
  });
  console.log("count", count, "withExt", withExt);
  console.log(JSON.stringify(one, null, 2));
}

main()
  .finally(() => prisma.$disconnect());
