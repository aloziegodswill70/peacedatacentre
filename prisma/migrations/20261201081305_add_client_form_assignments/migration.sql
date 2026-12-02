-- CreateTable
CREATE TABLE "ClientFormAssignment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "assignedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientFormAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClientFormAssignment_organizationId_clientId_createdAt_idx" ON "ClientFormAssignment"("organizationId", "clientId", "createdAt");

-- CreateIndex
CREATE INDEX "ClientFormAssignment_organizationId_formId_idx" ON "ClientFormAssignment"("organizationId", "formId");

-- CreateIndex
CREATE UNIQUE INDEX "ClientFormAssignment_clientId_formId_key" ON "ClientFormAssignment"("clientId", "formId");

-- AddForeignKey
ALTER TABLE "ClientFormAssignment" ADD CONSTRAINT "ClientFormAssignment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientFormAssignment" ADD CONSTRAINT "ClientFormAssignment_clientId_organizationId_fkey" FOREIGN KEY ("clientId", "organizationId") REFERENCES "Client"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientFormAssignment" ADD CONSTRAINT "ClientFormAssignment_formId_organizationId_fkey" FOREIGN KEY ("formId", "organizationId") REFERENCES "Form"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientFormAssignment" ADD CONSTRAINT "ClientFormAssignment_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
