-- CreateTable
CREATE TABLE "applications" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "job_listing_id" INTEGER NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'saved',
    "notes" TEXT,
    "status_changed_at" TIMESTAMPTZ NOT NULL,
    "applied_at" TIMESTAMPTZ,
    "follow_up_reminded_at" TIMESTAMPTZ,
    "deadline_on" DATE,
    "deadline_reminded_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_events" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "type" VARCHAR(16) NOT NULL,
    "status" VARCHAR(16),
    "round" SMALLINT,
    "note" TEXT,
    "occurred_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "application_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_notes" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "company_key" VARCHAR(120) NOT NULL,
    "company" VARCHAR(160) NOT NULL,
    "fact" TEXT NOT NULL,
    "source_url" VARCHAR(2048),
    "origin" VARCHAR(8) NOT NULL,
    "approved" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "applications_user_id_status_idx" ON "applications"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "applications_user_id_job_listing_id_key" ON "applications"("user_id", "job_listing_id");

-- CreateIndex
CREATE INDEX "application_events_application_id_occurred_at_idx" ON "application_events"("application_id", "occurred_at");

-- CreateIndex
CREATE INDEX "company_notes_user_id_company_key_idx" ON "company_notes"("user_id", "company_key");

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_job_listing_id_fkey" FOREIGN KEY ("job_listing_id") REFERENCES "job_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_events" ADD CONSTRAINT "application_events_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_notes" ADD CONSTRAINT "company_notes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

