-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "categoryId" TEXT;

-- CreateTable
CREATE TABLE "DocumentCategory" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentCategory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DocumentCategory_organizationId_isActive_sortOrder_idx" ON "DocumentCategory"("organizationId", "isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentCategory_id_organizationId_key" ON "DocumentCategory"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentCategory_organizationId_normalizedName_key" ON "DocumentCategory"("organizationId", "normalizedName");

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_categoryId_organizationId_fkey" FOREIGN KEY ("categoryId", "organizationId") REFERENCES "DocumentCategory"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentCategory" ADD CONSTRAINT "DocumentCategory_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
