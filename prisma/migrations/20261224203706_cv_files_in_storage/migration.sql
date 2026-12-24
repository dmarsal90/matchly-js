-- AlterTable
ALTER TABLE "cv_documents" DROP COLUMN "content",
ADD COLUMN     "path" TEXT NOT NULL;

