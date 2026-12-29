import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const DEFAULT_PASSWORD = "password123";

const CRM_USERS = [
  { username: "usama", firstName: "Usama Makda", role: Role.ADMIN },
  { username: "anjali", firstName: "Anjali", role: Role.ADMIN },
  { username: "rafiq", firstName: "Rafiq Makhani", role: Role.MANAGER },
  { username: "neelam", firstName: "Neelam Shabir", role: Role.EMPLOYEE },
  { username: "samiya", firstName: "Samiya Khan", role: Role.EMPLOYEE },
  { username: "dawood", firstName: "Dawood", role: Role.EMPLOYEE },
  { username: "mubashir", firstName: "Mubashir", role: Role.EMPLOYEE },
];

async function main() {
  console.log("Replacing CRM users with username-based accounts...");

  await prisma.loginSession.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.activityLog.deleteMany();
  await prisma.task.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);

  for (const user of CRM_USERS) {
    await prisma.user.create({
      data: {
        username: user.username,
        passwordHash,
        adminVisiblePassword: DEFAULT_PASSWORD,
        firstName: user.firstName,
        role: user.role,
      },
    });
    console.log(`  + ${user.username} (${user.role}) — ${user.firstName}`);
  }

  console.log(`\nDone. All users use password: ${DEFAULT_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
