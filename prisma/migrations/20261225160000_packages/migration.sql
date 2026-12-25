-- CreateTable
CREATE TABLE "application_packages" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "job_listing_id" INTEGER NOT NULL,
    "status" VARCHAR(16) NOT NULL,
    "language" VARCHAR(8) NOT NULL,
    "tone" VARCHAR(16) NOT NULL,
    "length" VARCHAR(8) NOT NULL,
    "cover_letter" TEXT,
    "resume" TEXT,
    "master_resume" TEXT,
    "letter_source" VARCHAR(8),
    "resume_source" VARCHAR(8),
    "warnings" JSONB NOT NULL DEFAULT '[]',
    "error" VARCHAR(40),
    "approved_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_packages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "application_packages_user_id_job_listing_id_idx" ON "application_packages"("user_id", "job_listing_id");

-- AddForeignKey
ALTER TABLE "application_packages" ADD CONSTRAINT "application_packages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_packages" ADD CONSTRAINT "application_packages_job_listing_id_fkey" FOREIGN KEY ("job_listing_id") REFERENCES "job_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

