-- CreateTable
CREATE TABLE "app_schema"."health_checks" (
    "id" SERIAL NOT NULL,
    "check_datetime" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "health_checks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_schema"."users" (
    "id" SERIAL NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "validated" INTEGER NOT NULL DEFAULT 0,
    "is_email_sent" INTEGER NOT NULL DEFAULT 0,
    "account_created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "account_updated" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_schema"."products" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "manufacturer" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "date_added" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "date_last_updated" TIMESTAMP(3) NOT NULL,
    "owner_user_id" INTEGER NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_schema"."images" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "file_name" TEXT NOT NULL,
    "date_added" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "s3_key" TEXT NOT NULL,

    CONSTRAINT "images_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "health_checks_check_datetime_idx" ON "app_schema"."health_checks"("check_datetime");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "app_schema"."users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "products_sku_key" ON "app_schema"."products"("sku");

-- AddForeignKey
ALTER TABLE "app_schema"."products" ADD CONSTRAINT "products_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "app_schema"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_schema"."images" ADD CONSTRAINT "images_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "app_schema"."products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
