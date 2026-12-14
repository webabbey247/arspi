import "server-only"
import { UTApi } from "uploadthing/server"
import type { FileScan, FileScanStatus } from "@prisma/client"
import { db } from "@/lib/db"
import { scanFile, scannerConfigured, type ScanPolicy } from "@/lib/cloudmersive"
import { isUploadThingUrl } from "@/lib/upload-url"
import type { UploadScanResult } from "@/lib/file-scan"

/** The uploaders whose files are scanned, and what each may contain. Images
 *  and staff-only PDFs aren't scanned (low risk; keeps scan volume down). */
const POLICIES = {
  // Public career applicants: CVs and cover letters only.
  documentUploader:   { restrictFileTypes: ".pdf,.doc,.docx" },
  assignmentUploader: { restrictFileTypes: ".pdf,.doc,.docx" },
  // Project work can legitimately be code, or a deck with an embedded chart.
  projectUploader:    { allowScripts: true, allowEmbeddedObjects: true },
} satisfies Record<string, ScanPolicy>

export type ScannedUploader = keyof typeof POLICIES

/** A PENDING row older than this is treated as a scan that died midway. */
const STALE_PENDING_MS = 2 * 60_000

type UploadedFile = { ufsUrl: string; key: string; name: string }

/** Scans a just-uploaded file (called from the uploader's onUploadComplete).
 *  An infected file is deleted from storage straight away. */
export async function scanUpload(file: UploadedFile, uploader: ScannedUploader, uploaderId: string | null): Promise<UploadScanResult> {
  if (!scannerConfigured()) return "SKIPPED"
  const row = await db.fileScan.upsert({
    where:  { url: file.ufsUrl },
    create: { url: file.ufsUrl, fileKey: file.key, fileName: file.name, uploader, uploaderId },
    update: { status: "PENDING" },
  })
  return runScan(row)
}

async function runScan(row: FileScan): Promise<FileScanStatus> {
  let status: FileScanStatus
  let threats: string[] | { error: string }
  try {
    const download = await fetch(row.url, { signal: AbortSignal.timeout(60_000) })
    if (!download.ok) throw new Error(`Could not fetch the upload (${download.status})`)
    const verdict = await scanFile(await download.blob(), row.fileName, POLICIES[row.uploader as ScannedUploader] ?? {})
    status  = verdict.clean ? "CLEAN" : "INFECTED"
    threats = verdict.threats
  } catch (e) {
    console.error("[file-scan]", row.url, e)
    status  = "FAILED"
    threats = { error: e instanceof Error ? e.message : String(e) }
  }

  if (status === "INFECTED") {
    console.warn("[file-scan] blocked upload", { url: row.url, uploader: row.uploader, threats })
    await new UTApi().deleteFiles(row.fileKey).catch(e => console.error("[file-scan] delete failed", row.fileKey, e))
  }
  await db.fileScan.update({
    where: { id: row.id },
    data:  { status, threats, scannedAt: new Date() },
  })
  return status
}

/** Checks the files on a submission before it is saved. Returns the error to
 *  show, or null. Every file must have come through a scanned uploader and
 *  not been blocked; a scan that is still running or failed is let through
 *  (staff can't open it until it passes). */
export async function checkSubmittedFiles(urls: string[]): Promise<string | null> {
  if (!scannerConfigured() || urls.length === 0) return null
  const rows = await db.fileScan.findMany({ where: { url: { in: urls } }, select: { url: true, status: true, fileName: true } })
  const byUrl = new Map(rows.map(r => [r.url, r]))
  for (const url of urls) {
    const row = byUrl.get(url)
    if (!row) return "We couldn't find that upload. Please upload the file again."
    if (row.status === "INFECTED") return `“${row.fileName}” didn't pass our security check. Please upload a different file.`
  }
  return null
}

export type StaffFileAccess =
  | { ok: true; url: string }
  | { ok: false; reason: "blocked" | "scanning" | "unavailable" }

/** Whether staff may open an uploaded file. A failed or stuck scan is retried
 *  here, so a scanner outage heals itself the next time someone opens it. */
export async function resolveStaffFile(url: string): Promise<StaffFileAccess> {
  let row = await db.fileScan.findUnique({ where: { url } })

  // Uploaded before scanning was switched on: no record to go by.
  if (!row) return isUploadThingUrl(url) ? { ok: true, url } : { ok: false, reason: "unavailable" }

  const stuck = row.status === "PENDING" && Date.now() - row.createdAt.getTime() > STALE_PENDING_MS
  if ((row.status === "FAILED" || stuck) && scannerConfigured()) {
    await runScan(row)
    row = await db.fileScan.findUniqueOrThrow({ where: { id: row.id } })
  }

  switch (row.status) {
    case "CLEAN":    return { ok: true, url }
    case "INFECTED": return { ok: false, reason: "blocked" }
    case "PENDING":  return { ok: false, reason: "scanning" }
    default:         return { ok: false, reason: "unavailable" }
  }
}
