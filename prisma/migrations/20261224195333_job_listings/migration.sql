-- Trigram index for searching inside titles.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- DropIndex
DROP INDEX "job_listings_status_sort_at_idx";

-- AlterTable
ALTER TABLE "job_listings" ADD COLUMN     "allowed_regions" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "canonical_url" VARCHAR(2000) NOT NULL DEFAULT '',
ADD COLUMN     "category" VARCHAR(40),
ADD COLUMN     "city" VARCHAR(80),
ADD COLUMN     "close_reason" VARCHAR(32),
ADD COLUMN     "closed_at" TIMESTAMPTZ,
ADD COLUMN     "company_logo_url" VARCHAR(1000),
ADD COLUMN     "content_hash" VARCHAR(64) NOT NULL DEFAULT '',
ADD COLUMN     "country_code" VARCHAR(2),
ADD COLUMN     "description" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "duplicate_of_id" INTEGER,
ADD COLUMN     "employment_type" VARCHAR(24),
ADD COLUMN     "external_id" TEXT,
ADD COLUMN     "fingerprint" VARCHAR(32) NOT NULL DEFAULT '',
ADD COLUMN     "first_seen_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "flag_reasons" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "last_seen_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "link_checked_at" TIMESTAMPTZ,
ADD COLUMN     "posted_at" TIMESTAMPTZ,
ADD COLUMN     "remote_scope" VARCHAR(24),
ADD COLUMN     "role" VARCHAR(40),
ADD COLUMN     "salary_annual_max" DECIMAL(14,2),
ADD COLUMN     "salary_annual_min" DECIMAL(14,2),
ADD COLUMN     "salary_currency" VARCHAR(3),
ADD COLUMN     "salary_max" DECIMAL(14,2),
ADD COLUMN     "salary_min" DECIMAL(14,2),
ADD COLUMN     "salary_period" VARCHAR(8),
ADD COLUMN     "salary_text" TEXT,
ADD COLUMN     "search_vector" tsvector,
ADD COLUMN     "seniority" VARCHAR(16),
ADD COLUMN     "source_url" VARCHAR(2000),
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "work_mode" VARCHAR(16) NOT NULL DEFAULT 'remote',
ALTER COLUMN "title" SET DATA TYPE VARCHAR(500),
ALTER COLUMN "location" SET DATA TYPE VARCHAR(500),
ALTER COLUMN "apply_url" SET DATA TYPE VARCHAR(2000),
ALTER COLUMN "status" SET DATA TYPE VARCHAR(16),
ALTER COLUMN "sort_at" SET DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "sources" ADD COLUMN     "consecutive_failures" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "last_error" TEXT,
ADD COLUMN     "last_fetched_at" TIMESTAMPTZ,
ADD COLUMN     "last_succeeded_at" TIMESTAMPTZ,
ADD COLUMN     "requires_attribution" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "terms_url" TEXT;

-- Rows that existed before get their own id as external id.
UPDATE "job_listings" SET "external_id" = "id"::text;
ALTER TABLE "job_listings" ALTER COLUMN "external_id" SET NOT NULL;

-- CreateTable
CREATE TABLE "job_apply_options" (
    "id" SERIAL NOT NULL,
    "job_listing_id" INTEGER NOT NULL,
    "publisher" VARCHAR(120) NOT NULL,
    "url" VARCHAR(2000) NOT NULL,
    "is_direct" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "job_apply_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_views" (
    "user_id" INTEGER NOT NULL,
    "job_listing_id" INTEGER NOT NULL,
    "viewed_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "job_views_pkey" PRIMARY KEY ("user_id","job_listing_id")
);

-- CreateIndex
CREATE INDEX "job_apply_options_job_listing_id_idx" ON "job_apply_options"("job_listing_id");

-- CreateIndex
CREATE INDEX "job_listings_status_sort_at_id_idx" ON "job_listings"("status", "sort_at", "id");

-- CreateIndex
CREATE INDEX "job_listings_fingerprint_idx" ON "job_listings"("fingerprint");

-- CreateIndex
CREATE INDEX "job_listings_canonical_url_idx" ON "job_listings" USING HASH ("canonical_url");

-- CreateIndex
CREATE INDEX "job_listings_country_code_city_idx" ON "job_listings"("country_code", "city");

-- CreateIndex
CREATE INDEX "job_listings_tags_idx" ON "job_listings" USING GIN ("tags");

-- CreateIndex
CREATE INDEX "job_listings_allowed_regions_idx" ON "job_listings" USING GIN ("allowed_regions");

-- CreateIndex
CREATE INDEX "job_listings_search_vector_gin" ON "job_listings" USING GIN ("search_vector");

-- CreateIndex
CREATE UNIQUE INDEX "job_listings_source_id_external_id_key" ON "job_listings"("source_id", "external_id");

-- AddForeignKey
ALTER TABLE "job_listings" ADD CONSTRAINT "job_listings_duplicate_of_id_fkey" FOREIGN KEY ("duplicate_of_id") REFERENCES "job_listings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_apply_options" ADD CONSTRAINT "job_apply_options_job_listing_id_fkey" FOREIGN KEY ("job_listing_id") REFERENCES "job_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_views" ADD CONSTRAINT "job_views_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_views" ADD CONSTRAINT "job_views_job_listing_id_fkey" FOREIGN KEY ("job_listing_id") REFERENCES "job_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- CreateIndex
CREATE INDEX "job_listings_title_idx" ON "job_listings" USING GIN ("title" gin_trgm_ops);

-- sort_at and search_vector are derived; a trigger keeps them whatever writes the row.
CREATE FUNCTION job_listings_derive() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.posted_at IS NOT NULL THEN NEW.sort_at := NEW.posted_at;
    ELSIF TG_OP = 'INSERT' THEN NEW.sort_at := COALESCE(NEW.sort_at, NEW.first_seen_at);
    END IF;
    NEW.search_vector :=
        setweight(to_tsvector('simple', coalesce(NEW.title, '')), 'A') ||
        setweight(to_tsvector('simple', coalesce(NEW.company, '')), 'B') ||
        setweight(to_tsvector('simple', array_to_string(coalesce(NEW.tags, ARRAY[]::text[]), ' ')), 'B') ||
        setweight(to_tsvector('simple', left(regexp_replace(coalesce(NEW.description, ''), '<[^>]+>', ' ', 'g'), 20000)), 'D');
    RETURN NEW;
END $$;

CREATE TRIGGER job_listings_derive BEFORE INSERT OR UPDATE ON "job_listings" FOR EACH ROW EXECUTE FUNCTION job_listings_derive();

UPDATE "job_listings" SET "title" = "title";
