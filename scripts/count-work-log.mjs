import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const count = await prisma.additionalWorkLog.count();
console.log(`work log records: ${count}`);
await prisma.$disconnect();
