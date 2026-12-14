/** Client-safe pieces of upload scanning, shared by the upload forms, the
 *  submission APIs and the staff screens. The scanning itself lives in
 *  services/file-scan.service.ts. */

/** The scan outcome an uploader returns with the file. "SKIPPED" when
 *  scanning is switched off (no API key). */
export type UploadScanResult = "CLEAN" | "INFECTED" | "PENDING" | "FAILED" | "SKIPPED"

export const SCAN_BLOCKED_MESSAGE =
  "This file didn't pass our security check, so it wasn't accepted. Files containing macros, " +
  "scripts or passwords, or that aren't really the type their name says, are blocked. " +
  "Please upload a different copy — saving it as a PDF usually works."

/** The message to show for an upload the scanner rejected, or null. */
export function scanRejection(serverData: { scan?: UploadScanResult } | null | undefined): string | null {
  return serverData?.scan === "INFECTED" ? SCAN_BLOCKED_MESSAGE : null
}

/** Staff open uploaded files through this, never the raw storage URL, so a
 *  file is only served once it has passed the scan. */
export function staffFileHref(url: string): string {
  return `/api/files/open?url=${encodeURIComponent(url)}`
}
