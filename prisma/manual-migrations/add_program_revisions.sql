-- ============================================================
-- Manual migration: add_program_revisions
--
--   * program_revisions — edit requests on published programmes. The
--     proposed content sits here until an admin approves it; the live
--     courses row is not touched before then.
--   * One open request per programme (partial unique index).
--
-- Purely additive: no existing table or row is changed.
--   npm run db:exec -- prisma/manual-migrations/add_program_revisions.sql
--   npm run db:generate
--
-- Idempotent. Reversible:
--   DROP TABLE program_revisions;
--   DROP TYPE "RevisionStatus"; DROP TYPE "RevisionKind";
-- ============================================================

BEGIN;

DO $$ BEGIN
  CREATE TYPE "RevisionKind" AS ENUM ('MINOR', 'MAJOR', 'FULL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "RevisionStatus" AS ENUM
    ('DRAFT', 'SUBMITTED', 'CHANGES_REQUESTED', 'APPROVED', 'REJECTED', 'WITHDRAWN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "program_revisions" (
  "id"            TEXT             NOT NULL,
  "courseId"      TEXT             NOT NULL,
  "kind"          "RevisionKind"   NOT NULL,
  "status"        "RevisionStatus" NOT NULL DEFAULT 'DRAFT',
  "content"       JSONB            NOT NULL,
  "baseContent"   JSONB            NOT NULL,
  "baseUpdatedAt" TIMESTAMP(3)     NOT NULL,
  "authorId"      TEXT,
  "note"          TEXT,
  "submittedAt"   TIMESTAMP(3),
  "reviewerId"    TEXT,
  "decidedAt"     TIMESTAMP(3),
  "decisionNote"  TEXT,
  "createdAt"     TIMESTAMP(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP(3)     NOT NULL,
  CONSTRAINT "program_revisions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "program_revisions_courseId_status_idx"
  ON "program_revisions"("courseId", "status");
CREATE INDEX IF NOT EXISTS "program_revisions_status_submittedAt_idx"
  ON "program_revisions"("status", "submittedAt");

-- At most one open request per programme.
CREATE UNIQUE INDEX IF NOT EXISTS "program_revisions_one_open_per_course"
  ON "program_revisions"("courseId")
  WHERE "status" IN ('DRAFT', 'SUBMITTED', 'CHANGES_REQUESTED');

DO $$ BEGIN
  ALTER TABLE "program_revisions" ADD CONSTRAINT "program_revisions_courseId_fkey"
    FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "program_revisions" ADD CONSTRAINT "program_revisions_authorId_fkey"
    FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "program_revisions" ADD CONSTRAINT "program_revisions_reviewerId_fkey"
    FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

COMMIT;
