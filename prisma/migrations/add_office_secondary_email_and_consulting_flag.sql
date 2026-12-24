-- 1. Offices: an optional second email address, shown on the Contact page.
-- 2. Projects: a "Show on Consulting page" switch. The projects already on the
--    Consulting page (the first three in Research Projects order) start
--    switched on, so the page looks the same until an admin changes it.
-- Safe to run more than once.

BEGIN;

ALTER TABLE "global_offices" ADD COLUMN IF NOT EXISTS "secondaryEmail" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'projects' AND column_name = 'showOnConsulting'
  ) THEN
    ALTER TABLE "projects" ADD COLUMN "showOnConsulting" BOOLEAN NOT NULL DEFAULT false;
    UPDATE "projects" SET "showOnConsulting" = true
    WHERE "id" IN (
      SELECT "id" FROM "projects" ORDER BY "displayOrder" ASC, "createdAt" DESC LIMIT 3
    );
  END IF;
END $$;

COMMIT;
