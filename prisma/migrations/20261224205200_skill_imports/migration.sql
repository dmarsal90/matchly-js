-- AlterTable
ALTER TABLE "profiles" ADD COLUMN     "search_profile" JSONB;

-- CreateTable
CREATE TABLE "profile_imports" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "source" VARCHAR(16) NOT NULL,
    "status" VARCHAR(16) NOT NULL,
    "reference" TEXT,
    "payload" TEXT,
    "error" TEXT,
    "confirmed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "profile_imports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "profile_imports_user_id_source_status_idx" ON "profile_imports"("user_id", "source", "status");

-- AddForeignKey
ALTER TABLE "profile_imports" ADD CONSTRAINT "profile_imports_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

