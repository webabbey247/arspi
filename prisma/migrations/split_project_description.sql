-- Splits each project's single description into three sections:
-- challenge ("The challenge"), approach ("What we did") and outcome ("Outcome").
--
-- Existing descriptions are written as  <hN>heading</hN> text  three times,
-- so they are split at their headings. A description that does not have
-- exactly three headings goes into challenge whole, to be split by hand.
--
-- The old description column is kept (no longer required) as a backup until
-- the new fields are checked; drop it afterwards. Safe to run more than once.

BEGIN;

ALTER TABLE "projects"
  ADD COLUMN IF NOT EXISTS "challenge" TEXT,
  ADD COLUMN IF NOT EXISTS "approach"  TEXT,
  ADD COLUMN IF NOT EXISTS "outcome"   TEXT;

UPDATE "projects" p SET
  "challenge" = CASE WHEN array_length(s.parts, 1) = 4 THEN s.parts[1] || s.parts[2] ELSE p."description" END,
  "approach"  = CASE WHEN array_length(s.parts, 1) = 4 THEN s.parts[3] ELSE '' END,
  "outcome"   = CASE WHEN array_length(s.parts, 1) = 4 THEN s.parts[4] ELSE '' END
FROM (
  SELECT "id", regexp_split_to_array("description", '<h[1-6][^>]*>[^<]*</h[1-6]>') AS parts
  FROM "projects"
) s
WHERE s."id" = p."id" AND p."challenge" IS NULL;

ALTER TABLE "projects"
  ALTER COLUMN "challenge" SET NOT NULL,
  ALTER COLUMN "approach"  SET NOT NULL,
  ALTER COLUMN "outcome"   SET NOT NULL,
  ALTER COLUMN "description" DROP NOT NULL;

COMMIT;
