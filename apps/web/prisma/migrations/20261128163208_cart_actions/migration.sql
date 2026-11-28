-- CreateTable
CREATE TABLE "CartAction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "lines" JSONB NOT NULL,
    "total" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CartAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CartAction_userId_createdAt_idx" ON "CartAction"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "CartAction" ADD CONSTRAINT "CartAction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

