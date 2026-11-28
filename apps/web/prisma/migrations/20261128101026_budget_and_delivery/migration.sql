-- AlterTable
ALTER TABLE "Meal" ADD COLUMN     "cost" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "DeliveryConnection" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "clientInfo" JSONB,
    "tokens" JSONB,
    "codeVerifier" TEXT,
    "state" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliveryConnection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryConnection_userId_provider_key" ON "DeliveryConnection"("userId", "provider");

-- AddForeignKey
ALTER TABLE "DeliveryConnection" ADD CONSTRAINT "DeliveryConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

