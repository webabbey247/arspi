/** What a learner may attach to a file assignment. Shared by the upload form,
 *  the UploadThing route and the submission API, so the three never disagree. */

export const ASSIGNMENT_MAX_MB    = 10
export const ASSIGNMENT_MAX_BYTES = ASSIGNMENT_MAX_MB * 1024 * 1024

export const ASSIGNMENT_ACCEPT = ".pdf,.doc,.docx"

const ALLOWED: Record<string, string> = {
  pdf:  "application/pdf",
  doc:  "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}

export const ASSIGNMENT_TYPE_ERROR = "Only PDF or Word documents (.pdf, .doc, .docx) can be submitted."
export const ASSIGNMENT_SIZE_ERROR = `The file is larger than ${ASSIGNMENT_MAX_MB} MB. Please reduce its size and try again.`

function extension(name: string): string {
  const dot = name.lastIndexOf(".")
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : ""
}

/** True if the file name ends in an allowed extension. */
export function hasAllowedExtension(name: string): boolean {
  return extension(name) in ALLOWED
}

/** True if `mime` is one of the allowed document types. Some browsers report
 *  an empty type for .doc/.docx, so an empty type is left to the extension
 *  check and the server-side check after upload. */
export function isAllowedMime(mime: string): boolean {
  const m = mime.split(";")[0].trim().toLowerCase()
  return Object.values(ALLOWED).includes(m)
}

/** Client-side check before uploading. Returns an error message, or null. */
export function checkAssignmentFile(file: { name: string; type: string; size: number }): string | null {
  if (!hasAllowedExtension(file.name)) return ASSIGNMENT_TYPE_ERROR
  if (file.type && !isAllowedMime(file.type)) return ASSIGNMENT_TYPE_ERROR
  if (file.size > ASSIGNMENT_MAX_BYTES) return ASSIGNMENT_SIZE_ERROR
  return null
}

export function fmtFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return ""
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
