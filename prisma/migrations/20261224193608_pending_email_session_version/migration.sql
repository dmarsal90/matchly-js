-- AlterTable
ALTER TABLE "users" ADD COLUMN     "pending_email" TEXT,
ADD COLUMN     "session_version" INTEGER NOT NULL DEFAULT 0;
