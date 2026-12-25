-- CreateTable
CREATE TABLE "web_vitals" (
    "day" DATE NOT NULL,
    "metric" VARCHAR(4) NOT NULL,
    "page" VARCHAR(80) NOT NULL,
    "samples" INTEGER NOT NULL,
    "total" DOUBLE PRECISION NOT NULL,
    "worst" INTEGER NOT NULL,

    CONSTRAINT "web_vitals_pkey" PRIMARY KEY ("day","metric","page")
);
