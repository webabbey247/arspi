-- Consulting page proposal requests, and the site-wide contact details shown
-- on the Contact page. Both are new tables; nothing existing is changed.
BEGIN;

CREATE TABLE IF NOT EXISTS consultation_requests (
  "id"           TEXT PRIMARY KEY,
  "fullName"     TEXT NOT NULL,
  "organisation" TEXT NOT NULL,
  "email"        TEXT NOT NULL,
  "phone"        TEXT,
  "serviceArea"  TEXT NOT NULL,
  "timeline"     TEXT NOT NULL,
  "budget"       TEXT NOT NULL,
  "message"      TEXT NOT NULL,
  "status"       "ContactStatus" NOT NULL DEFAULT 'NEW',
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "consultation_requests_createdAt_idx" ON consultation_requests ("createdAt");

CREATE TABLE IF NOT EXISTS site_settings (
  "id"           TEXT PRIMARY KEY DEFAULT 'default',
  "contactEmail" TEXT,
  "contactPhone" TEXT,
  "updatedAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Starts with the email the Contact page shows today.
INSERT INTO site_settings ("id", "contactEmail") VALUES ('default', 'support@iarps.com')
ON CONFLICT ("id") DO NOTHING;

COMMIT;
