-- AlterTable
ALTER TABLE "job_listings" ADD COLUMN     "requirements" JSONB;

-- CreateTable
CREATE TABLE "job_matches" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "job_listing_id" INTEGER NOT NULL,
    "score" SMALLINT NOT NULL,
    "level" VARCHAR(8) NOT NULL,
    "eligible" BOOLEAN NOT NULL,
    "ineligible_reason" VARCHAR(32),
    "result" JSONB NOT NULL,
    "computed_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "job_matches_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "job_matches_user_id_eligible_score_idx" ON "job_matches"("user_id", "eligible", "score");

-- CreateIndex
CREATE UNIQUE INDEX "job_matches_user_id_job_listing_id_key" ON "job_matches"("user_id", "job_listing_id");

-- AddForeignKey
ALTER TABLE "job_matches" ADD CONSTRAINT "job_matches_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_matches" ADD CONSTRAINT "job_matches_job_listing_id_fkey" FOREIGN KEY ("job_listing_id") REFERENCES "job_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

