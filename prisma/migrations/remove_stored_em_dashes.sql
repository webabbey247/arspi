-- The client asked for no em dashes anywhere on the site. Stored content had
-- them in two places only. Safe to run more than once.

-- Insights: each is an unspaced pair around an aside ("sectors—including …
-- institutions—require"), so both become commas.
UPDATE "insights" SET "body" = replace("body", '—', ', ') WHERE "body" LIKE '%—%';

-- Edit-request notifications: "Submitted by X — "note"" reads as
-- "Submitted by X: "note"", the wording new notifications now use.
UPDATE "notifications" SET "body" = replace("body", ' — ', ': ') WHERE "body" LIKE '% — %';
