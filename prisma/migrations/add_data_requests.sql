-- Phase 6: a log of personal-data exports, corrections and deletions.
-- Safe to run more than once.
CREATE TABLE IF NOT EXISTS "data_requests" (
  "id"        TEXT PRIMARY KEY,
  "kind"      TEXT NOT NULL,
  "emailHash" TEXT NOT NULL,
  "userId"    TEXT,
  "adminId"   TEXT NOT NULL,
  "summary"   JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "data_requests_emailHash_idx" ON "data_requests"("emailHash");
