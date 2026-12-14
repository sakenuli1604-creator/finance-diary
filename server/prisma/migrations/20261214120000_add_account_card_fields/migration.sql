-- AlterTable
ALTER TABLE "Account" ADD COLUMN "type" TEXT NOT NULL DEFAULT 'other',
ADD COLUMN "bankName" TEXT,
ADD COLUMN "cardLast4" TEXT,
ADD COLUMN "progressGoalId" TEXT;
