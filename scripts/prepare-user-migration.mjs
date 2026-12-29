import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Clearing user-linked rows before username migration...");

  await prisma.loginSession.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.activityLog.deleteMany();
  await prisma.task.deleteMany();
  await prisma.user.deleteMany();

  console.log("User table cleared.");
  console.log("Next: npx prisma db push --accept-data-loss");
  console.log("Then: node scripts/seed-users-only.mjs");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
