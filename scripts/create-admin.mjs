import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const username = (process.argv[2] ?? "").trim().toLowerCase();
const password = process.argv[3] ?? "";
const firstName = process.argv[4] ?? "Admin";

if (!username || !password) {
  console.error("Usage: node scripts/create-admin.mjs <username> <password> [firstName]");
  process.exit(1);
}

if (!/^[a-z0-9._-]{2,32}$/.test(username)) {
  console.error("Username must be 2-32 chars: lowercase letters, numbers, dots, hyphens, underscores.");
  process.exit(1);
}

if (password.length < 10) {
  console.error("Password must be at least 10 characters.");
  process.exit(1);
}

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) {
    console.error(`User "${username}" already exists.`);
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.create({
    data: {
      username,
      passwordHash,
      firstName,
      role: Role.ADMIN,
    },
  });

  console.log(`Admin created: ${username}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
