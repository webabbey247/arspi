-- Offices: a "Main office" flag. The main office shows beside the Contact
-- page form; the other offices are listed below it. The first active office
-- (in the order the site lists them) becomes the main one if none is set.
-- Safe to run more than once.

BEGIN;

ALTER TABLE "global_offices" ADD COLUMN IF NOT EXISTS "isMain" BOOLEAN NOT NULL DEFAULT false;

UPDATE "global_offices" SET "isMain" = true
WHERE NOT EXISTS (SELECT 1 FROM "global_offices" WHERE "isMain")
  AND "id" = (
    SELECT "id" FROM "global_offices" WHERE "active"
    ORDER BY "region" ASC, "displayOrder" ASC, "city" ASC LIMIT 1
  );

COMMIT;
