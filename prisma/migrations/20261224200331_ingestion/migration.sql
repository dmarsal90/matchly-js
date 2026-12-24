-- CreateTable
CREATE TABLE "ats_companies" (
    "id" SERIAL NOT NULL,
    "platform" VARCHAR(32) NOT NULL,
    "identifier" VARCHAR(120) NOT NULL,
    "name" TEXT NOT NULL,
    "website_url" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "last_job_count" INTEGER NOT NULL DEFAULT 0,
    "last_fetched_at" TIMESTAMPTZ,
    "last_error" TEXT,

    CONSTRAINT "ats_companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ingestion_runs" (
    "id" SERIAL NOT NULL,
    "source_id" INTEGER NOT NULL,
    "status" VARCHAR(16) NOT NULL,
    "fetched" INTEGER NOT NULL DEFAULT 0,
    "created" INTEGER NOT NULL DEFAULT 0,
    "updated" INTEGER NOT NULL DEFAULT 0,
    "unchanged" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "duplicates" INTEGER NOT NULL DEFAULT 0,
    "flagged" INTEGER NOT NULL DEFAULT 0,
    "closed" INTEGER NOT NULL DEFAULT 0,
    "failures" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "skip_reasons" JSONB,
    "error" TEXT,
    "started_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ,

    CONSTRAINT "ingestion_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ats_companies_platform_identifier_key" ON "ats_companies"("platform", "identifier");

-- CreateIndex
CREATE INDEX "ingestion_runs_source_id_started_at_idx" ON "ingestion_runs"("source_id", "started_at");

-- AddForeignKey
ALTER TABLE "ingestion_runs" ADD CONSTRAINT "ingestion_runs_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Employers followed out of the box.
INSERT INTO "ats_companies" ("platform", "identifier", "name", "website_url") VALUES
('greenhouse', 'gitlab', 'GitLab', 'https://about.gitlab.com'),
('greenhouse', 'canonical', 'Canonical', 'https://canonical.com'),
('greenhouse', 'grafanalabs', 'Grafana Labs', 'https://grafana.com'),
('greenhouse', 'mozilla', 'Mozilla', 'https://www.mozilla.org'),
('greenhouse', 'elastic', 'Elastic', 'https://www.elastic.co'),
('greenhouse', 'wikimedia', 'Wikimedia Foundation', 'https://wikimediafoundation.org'),
('lever', 'binance', 'Binance', 'https://www.binance.com'),
('lever', 'toptal', 'Toptal', 'https://www.toptal.com'),
('ashby', 'linear', 'Linear', 'https://linear.app'),
('ashby', 'posthog', 'PostHog', 'https://posthog.com'),
('ashby', 'zapier', 'Zapier', 'https://zapier.com'),
('ashby', 'supabase', 'Supabase', 'https://supabase.com'),
('workable', 'huggingface', 'Hugging Face', 'https://huggingface.co'),
('workable', 'assistant-launch', 'Assistant Launch', 'https://www.assistantlaunch.com'),
('smartrecruiters', 'Canva', 'Canva', 'https://www.canva.com'),
('smartrecruiters', 'Experian', 'Experian', 'https://www.experian.com')
ON CONFLICT DO NOTHING;
