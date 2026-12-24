-- Optional plain-text excerpts for the Consulting page project cards.
-- Empty (NULL) = the card shows the start of the full section instead,
-- so existing projects need no backfill. Safe to run more than once.
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "challengeExcerpt" TEXT;
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "approachExcerpt"  TEXT;
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "outcomeExcerpt"   TEXT;
