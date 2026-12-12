-- Readable certificate numbers (ARPS-2026-00042), workshop attendance and
-- workshop certificates of participation.
-- Safe to re-run: every step checks before it acts.

BEGIN;

-- ── 1. One number sequence shared by programme and workshop certificates ────
CREATE SEQUENCE IF NOT EXISTS certificate_number_seq START 1;

-- ── 2. Programme certificates get a number ──────────────────────────────────
ALTER TABLE certificates ADD COLUMN IF NOT EXISTS "number" TEXT;

-- Existing certificates: numbered in the order they were issued, using the
-- year each was issued.
UPDATE certificates c
SET "number" = 'ARPS-' || to_char(o."issuedAt", 'YYYY') || '-' || lpad(o.rn::text, 5, '0')
FROM (
  SELECT id, "issuedAt", row_number() OVER (ORDER BY "issuedAt", id) AS rn
  FROM certificates
) o
WHERE c.id = o.id AND c."number" IS NULL;

-- Carry on from the last number given out above.
SELECT setval(
  'certificate_number_seq',
  GREATEST((SELECT count(*) FROM certificates), 1),
  (SELECT count(*) > 0 FROM certificates)
);

-- New certificates are numbered by the database, so two issued at the same
-- moment can never get the same number.
ALTER TABLE certificates
  ALTER COLUMN "number" SET DEFAULT
    ('ARPS-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('certificate_number_seq')::text, 5, '0'));
ALTER TABLE certificates ALTER COLUMN "number" SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS certificates_number_key ON certificates ("number");

-- ── 3. Workshop attendance ──────────────────────────────────────────────────
ALTER TABLE workshop_registrations ADD COLUMN IF NOT EXISTS "attendedAt" TIMESTAMP(3);
ALTER TABLE workshop_registrations ADD COLUMN IF NOT EXISTS "attendanceMarkedById" TEXT;

DO $$ BEGIN
  ALTER TABLE workshop_registrations
    ADD CONSTRAINT "workshop_registrations_attendanceMarkedById_fkey"
    FOREIGN KEY ("attendanceMarkedById") REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── 4. Workshop certificates of participation ───────────────────────────────
-- Registrations are by name and email, not always an account, so the name,
-- title and details printed on the certificate are kept here as issued.
CREATE TABLE IF NOT EXISTS workshop_certificates (
  id               TEXT         PRIMARY KEY,
  "number"         TEXT         NOT NULL
                     DEFAULT ('ARPS-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('certificate_number_seq')::text, 5, '0')),
  "registrationId" TEXT         NOT NULL,
  "workshopId"     TEXT,
  "recipientName"  TEXT         NOT NULL,
  "email"          TEXT         NOT NULL,
  "workshopTitle"  TEXT         NOT NULL,
  "detailLine"     TEXT         NOT NULL DEFAULT '',
  "issuedAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "workshop_certificates_registrationId_fkey"
    FOREIGN KEY ("registrationId") REFERENCES workshop_registrations(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "workshop_certificates_workshopId_fkey"
    FOREIGN KEY ("workshopId") REFERENCES workshops(id) ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS workshop_certificates_number_key         ON workshop_certificates ("number");
CREATE UNIQUE INDEX IF NOT EXISTS workshop_certificates_registrationId_key ON workshop_certificates ("registrationId");
CREATE INDEX        IF NOT EXISTS workshop_certificates_workshopId_idx     ON workshop_certificates ("workshopId");

COMMIT;
