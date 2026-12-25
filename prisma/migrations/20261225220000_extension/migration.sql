-- CreateTable
CREATE TABLE "extension_tokens" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "last_used_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "extension_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "extension_tokens_token_hash_key" ON "extension_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "extension_tokens_user_id_idx" ON "extension_tokens"("user_id");

-- AddForeignKey
ALTER TABLE "extension_tokens" ADD CONSTRAINT "extension_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Starter list of public job boards, verified against each API; admins manage it from then on.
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
ON CONFLICT ("platform", "identifier") DO NOTHING;
