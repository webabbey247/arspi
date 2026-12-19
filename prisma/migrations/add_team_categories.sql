-- Team categories become admin-managed rows instead of a fixed enum.
-- Nothing is dropped: the old team_members.category column stays, so a
-- deployment still running the previous code keeps working.
BEGIN;

CREATE TABLE IF NOT EXISTS team_categories (
  "id"           TEXT PRIMARY KEY,
  "name"         TEXT NOT NULL,
  "slug"         TEXT NOT NULL,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "team_categories_name_key" ON team_categories ("name");
CREATE UNIQUE INDEX IF NOT EXISTS "team_categories_slug_key" ON team_categories ("slug");

-- The two existing groups, only on the first run.
INSERT INTO team_categories ("id", "name", "slug", "displayOrder")
SELECT * FROM (VALUES
  ('team-cat-executive', 'Executive Management', 'executive-management', 0),
  ('team-cat-staff',     'Our Staff',            'our-staff',            1)
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM team_categories);

-- Backfill before requiring the column. The default only serves the previous
-- code, which doesn't know about categoryId; the new code always sets it.
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'team_members' AND column_name = 'categoryId'
  ) THEN
    ALTER TABLE team_members ADD COLUMN "categoryId" TEXT;
    UPDATE team_members SET "categoryId" =
      CASE "category"::text WHEN 'EXECUTIVE_MANAGEMENT' THEN 'team-cat-executive' ELSE 'team-cat-staff' END;
    ALTER TABLE team_members
      ALTER COLUMN "categoryId" SET NOT NULL,
      ALTER COLUMN "categoryId" SET DEFAULT 'team-cat-staff',
      ADD CONSTRAINT "team_members_categoryId_fkey" FOREIGN KEY ("categoryId")
        REFERENCES team_categories ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS "team_members_categoryId_displayOrder_idx" ON team_members ("categoryId", "displayOrder");

COMMIT;
