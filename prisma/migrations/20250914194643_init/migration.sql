-- CreateTable
CREATE TABLE "dev_schema"."health_checks" (
    "id" SERIAL NOT NULL,
    "check_datetime" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "health_checks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "health_checks_check_datetime_idx" ON "dev_schema"."health_checks"("check_datetime");
