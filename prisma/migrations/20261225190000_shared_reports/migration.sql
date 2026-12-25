-- CreateTable
CREATE TABLE "shared_reports" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "html" TEXT NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "last_viewed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shared_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "shared_reports_token_hash_key" ON "shared_reports"("token_hash");

-- CreateIndex
CREATE INDEX "shared_reports_user_id_idx" ON "shared_reports"("user_id");

-- AddForeignKey
ALTER TABLE "shared_reports" ADD CONSTRAINT "shared_reports_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

