-- Malware scan results for uploaded files (Cloudmersive). Additive only.

DO $$ BEGIN
  CREATE TYPE "FileScanStatus" AS ENUM ('PENDING', 'CLEAN', 'INFECTED', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS file_scans (
  "id"         TEXT PRIMARY KEY,
  "url"        TEXT NOT NULL,
  "fileKey"    TEXT NOT NULL,
  "fileName"   TEXT NOT NULL,
  "uploader"   TEXT NOT NULL,
  "status"     "FileScanStatus" NOT NULL DEFAULT 'PENDING',
  "threats"    JSONB,
  "uploaderId" TEXT,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "scannedAt"  TIMESTAMP(3)
);

CREATE UNIQUE INDEX IF NOT EXISTS "file_scans_url_key" ON file_scans ("url");
