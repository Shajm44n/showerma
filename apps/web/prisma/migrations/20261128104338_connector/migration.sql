-- CreateTable
CREATE TABLE "ConnectorKey" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "hint" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),

    CONSTRAINT "ConnectorKey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalSuggestion" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source" TEXT NOT NULL,
    "slot" TEXT,
    "suggestions" JSONB NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "ExternalSuggestion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ConnectorKey_keyHash_key" ON "ConnectorKey"("keyHash");

-- CreateIndex
CREATE INDEX "ExternalSuggestion_userId_createdAt_idx" ON "ExternalSuggestion"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "ConnectorKey" ADD CONSTRAINT "ConnectorKey_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalSuggestion" ADD CONSTRAINT "ExternalSuggestion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

