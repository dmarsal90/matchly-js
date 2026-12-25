-- AlterTable
ALTER TABLE "users" ADD COLUMN     "anthropic_api_key" TEXT;

-- CreateTable
CREATE TABLE "ai_usages" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER,
    "task" VARCHAR(40) NOT NULL,
    "provider" VARCHAR(24) NOT NULL,
    "model" VARCHAR(120) NOT NULL,
    "key_owner" VARCHAR(8) NOT NULL,
    "input_tokens" INTEGER NOT NULL,
    "output_tokens" INTEGER NOT NULL,
    "cache_read_tokens" INTEGER NOT NULL,
    "cache_write_tokens" INTEGER NOT NULL,
    "cost_usd" DECIMAL(12,6) NOT NULL,
    "success" BOOLEAN NOT NULL,
    "error" VARCHAR(250),
    "duration_ms" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_usages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_usages_user_id_created_at_idx" ON "ai_usages"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "ai_usages_key_owner_created_at_idx" ON "ai_usages"("key_owner", "created_at");

-- AddForeignKey
ALTER TABLE "ai_usages" ADD CONSTRAINT "ai_usages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

