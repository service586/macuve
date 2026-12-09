-- AlterTable
ALTER TABLE "User" ADD COLUMN     "pinHash" TEXT,
ADD COLUMN     "pinFailures" INTEGER NOT NULL DEFAULT 0;
