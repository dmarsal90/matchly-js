-- CreateTable
CREATE TABLE "interview_preps" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "status" VARCHAR(16) NOT NULL,
    "language" VARCHAR(8) NOT NULL,
    "source" VARCHAR(8),
    "content" TEXT,
    "warnings" JSONB NOT NULL DEFAULT '[]',
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interview_preps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interview_answers" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "question_key" VARCHAR(40) NOT NULL,
    "answer" TEXT NOT NULL,
    "feedback" TEXT,
    "feedback_source" VARCHAR(8),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interview_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interview_sessions" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "score" INTEGER NOT NULL,
    "answered" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interview_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "interview_preps_application_id_key" ON "interview_preps"("application_id");

-- CreateIndex
CREATE UNIQUE INDEX "interview_answers_application_id_question_key_key" ON "interview_answers"("application_id", "question_key");

-- CreateIndex
CREATE INDEX "interview_sessions_application_id_idx" ON "interview_sessions"("application_id");

-- AddForeignKey
ALTER TABLE "interview_preps" ADD CONSTRAINT "interview_preps_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_answers" ADD CONSTRAINT "interview_answers_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_sessions" ADD CONSTRAINT "interview_sessions_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

