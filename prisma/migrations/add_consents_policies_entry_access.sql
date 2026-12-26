-- Phase 3: consent records, policy pages, entry requirements and the
-- 12-month access period. Safe to run more than once.

-- Consent records (one row per answer; append-only).
CREATE TABLE IF NOT EXISTS "consents" (
  "id"        TEXT PRIMARY KEY,
  "userId"    TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "kind"      TEXT NOT NULL,
  "accepted"  BOOLEAN NOT NULL,
  "wording"   TEXT NOT NULL,
  "version"   TEXT,
  "courseId"  TEXT,
  "evidence"  TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "consents_userId_idx" ON "consents"("userId");

-- Policy pages, empty until an administrator adds the text.
CREATE TABLE IF NOT EXISTS "policies" (
  "slug"      TEXT PRIMARY KEY,
  "title"     TEXT NOT NULL,
  "body"      TEXT NOT NULL DEFAULT '',
  "version"   INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "policies" ("slug", "title") VALUES
  ('terms',   'Terms and Conditions'),
  ('privacy', 'Privacy Policy'),
  ('refund',  'Refund Policy'),
  ('cookies', 'Cookie Policy')
ON CONFLICT ("slug") DO NOTHING;

-- Entry requirements: every existing program gets the client's default wording.
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "entryRequirements" TEXT NOT NULL
  DEFAULT 'This is an advanced program. You should have relevant education, or professional or research experience.';

-- Access period: 12 months from the original enrollment date.
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "accessEndsAt" TIMESTAMP(3);
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "accessReminderSentAt" TIMESTAMP(3);
UPDATE "enrollments" SET "accessEndsAt" = "enrolledAt" + INTERVAL '12 months' WHERE "accessEndsAt" IS NULL;
ALTER TABLE "enrollments" ALTER COLUMN "accessEndsAt" SET NOT NULL;

-- Marketing emails become opt-in for new profiles. Existing choices stay.
ALTER TABLE "profiles" ALTER COLUMN "emailOptIn" SET DEFAULT false;
