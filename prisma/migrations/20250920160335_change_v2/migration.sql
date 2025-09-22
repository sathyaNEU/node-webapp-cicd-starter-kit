-- CreateTable
CREATE TABLE "dev_schema"."users" (
    "id" SERIAL NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "account_created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "account_updated" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dev_schema"."products" (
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

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "dev_schema"."users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "products_sku_key" ON "dev_schema"."products"("sku");

-- AddForeignKey
ALTER TABLE "dev_schema"."products" ADD CONSTRAINT "products_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "dev_schema"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
