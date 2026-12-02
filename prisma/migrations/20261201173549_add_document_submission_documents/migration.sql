-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "displayName" TEXT NOT NULL DEFAULT 'Untitled document',
ADD COLUMN     "formSubmissionId" TEXT;

-- CreateIndex
CREATE INDEX "Document_formSubmissionId_idx" ON "Document"("formSubmissionId");

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_formSubmissionId_fkey" FOREIGN KEY ("formSubmissionId") REFERENCES "FormSubmission"("id") ON DELETE SET NULL ON UPDATE CASCADE;
