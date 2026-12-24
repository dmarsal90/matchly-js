-- CreateTable
CREATE TABLE "profiles" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "headline" TEXT,
    "phone" TEXT,
    "country" VARCHAR(2),
    "city" TEXT,
    "github_username" VARCHAR(39),
    "linkedin_url" TEXT,
    "portfolio_url" TEXT,
    "languages" JSONB NOT NULL DEFAULT '[]',
    "salary_min" INTEGER,
    "salary_currency" VARCHAR(3),
    "salary_period" VARCHAR(8),
    "work_modes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "employment_types" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "target_roles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "seniority" VARCHAR(16),
    "years_experience" INTEGER,
    "regions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "utc_offset_min" INTEGER,
    "utc_offset_max" INTEGER,
    "dealbreakers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "dealbreaker_notes" TEXT,
    "onboarding_completed_at" TIMESTAMPTZ,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cv_documents" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "content" BYTEA NOT NULL,
    "original_name" TEXT NOT NULL,
    "mime_type" VARCHAR(120) NOT NULL,
    "size" INTEGER NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "status" VARCHAR(16) NOT NULL DEFAULT 'uploaded',
    "extracted_text" TEXT,
    "error" TEXT,
    "extracted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cv_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_skills" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "source" VARCHAR(16) NOT NULL,
    "skill" VARCHAR(64) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "level" INTEGER,
    "years" DECIMAL(4,1),
    "last_used_year" INTEGER,
    "evidence" JSONB,

    CONSTRAINT "user_skills_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "profiles_user_id_key" ON "profiles"("user_id");

-- CreateIndex
CREATE INDEX "cv_documents_user_id_is_primary_idx" ON "cv_documents"("user_id", "is_primary");

-- CreateIndex
CREATE UNIQUE INDEX "user_skills_user_id_source_skill_key" ON "user_skills"("user_id", "source", "skill");

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cv_documents" ADD CONSTRAINT "cv_documents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_skills" ADD CONSTRAINT "user_skills_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

