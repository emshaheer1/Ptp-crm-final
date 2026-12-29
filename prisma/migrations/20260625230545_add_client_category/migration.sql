-- CreateEnum
CREATE TYPE "ClientCategory" AS ENUM ('BUSINESS', 'INDIVIDUAL', 'DIZA');

-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "category" "ClientCategory" NOT NULL DEFAULT 'BUSINESS';
