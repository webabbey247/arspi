-- Phase 5: enrollment approval, cancellation, refunds, withdrawal and the
-- inactivity check-in. Safe to run more than once.

-- New enrollment statuses.
ALTER TYPE "EnrollmentStatus" ADD VALUE IF NOT EXISTS 'PENDING_REVIEW';
ALTER TYPE "EnrollmentStatus" ADD VALUE IF NOT EXISTS 'DECLINED';
ALTER TYPE "EnrollmentStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

-- Per program: automatic approval (the default) or manual review.
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "manualReview" BOOLEAN NOT NULL DEFAULT false;

-- Decision, cancellation and inactivity details on each enrollment.
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "decidedAt"           TIMESTAMP(3);
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "decidedById"         TEXT;
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "declineReason"       TEXT;
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "declineNote"         TEXT;
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "cancelledAt"         TIMESTAMP(3);
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "cancelRequestedAt"   TIMESTAMP(3);
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "cancelSource"        TEXT;
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "cancelledById"       TEXT;
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "inactivityNoticeAt"  TIMESTAMP(3);
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "inactivityReply"     TEXT;
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "inactivityRepliedAt" TIMESTAMP(3);

-- The billing country Stripe reports, for the withdrawal right.
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "billingCountry" TEXT;

-- Refunds owed or made.
DO $$ BEGIN
  CREATE TYPE "RefundStatus" AS ENUM ('PENDING', 'PROCESSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "refunds" (
  "id"             TEXT PRIMARY KEY,
  "paymentId"      TEXT NOT NULL,
  "enrollmentId"   TEXT,
  "userId"         TEXT NOT NULL,
  "courseId"       TEXT NOT NULL,
  "amount"         DOUBLE PRECISION NOT NULL,
  "reason"         TEXT NOT NULL,
  "calculation"    JSONB,
  "status"         "RefundStatus" NOT NULL DEFAULT 'PENDING',
  "requestedAt"    TIMESTAMP(3) NOT NULL,
  "dueAt"          TIMESTAMP(3) NOT NULL,
  "processedAt"    TIMESTAMP(3),
  "processedById"  TEXT,
  "stripeRefundId" TEXT,
  "error"          TEXT,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "refunds_status_dueAt_idx" ON "refunds"("status", "dueAt");

-- The editable refund, withdrawal and inactivity rules (one row).
CREATE TABLE IF NOT EXISTS "enrollment_rules" (
  "id"                     TEXT PRIMARY KEY DEFAULT 'default',
  "fullRefundBusinessDays" INTEGER NOT NULL DEFAULT 3,
  "lowProgressDays"        INTEGER NOT NULL DEFAULT 14,
  "lowProgressMaxPercent"  INTEGER NOT NULL DEFAULT 20,
  "refundDueDays"          INTEGER NOT NULL DEFAULT 14,
  "withdrawalDays"         INTEGER NOT NULL DEFAULT 14,
  "blockEuUkPaid"          BOOLEAN NOT NULL DEFAULT true,
  "inactivityMonths"       INTEGER NOT NULL DEFAULT 3,
  "updatedAt"              TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "enrollment_rules" ("id") VALUES ('default') ON CONFLICT ("id") DO NOTHING;
