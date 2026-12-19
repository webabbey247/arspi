-- Estimated study minutes for a programme, worked out from its curriculum when
-- it is saved. Lists read this instead of loading every lesson (about 23 MB).
-- Null until backfilled; nothing existing is changed or removed.
ALTER TABLE courses ADD COLUMN IF NOT EXISTS "contentMinutes" INTEGER;
