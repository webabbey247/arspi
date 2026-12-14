import { createUploadthing, type FileRouter } from "uploadthing/server"
import { UploadThingError } from "uploadthing/server"
import { getSession } from "@/lib/session"
import { getClientIp, rateLimit } from "@/lib/rate-limit"
import { scanUpload } from "@/services/file-scan.service"

const f = createUploadthing()

async function requireAuthenticated() {
  const session = await getSession()
  if (!session) throw new UploadThingError("Unauthorized")
  return session
}

async function requireStaff() {
  const session = await getSession()
  if (!session || (session.role !== "ADMIN" && session.role !== "INSTRUCTOR")) {
    throw new UploadThingError("Unauthorized")
  }
  return session
}

export const ourFileRouter = {
  /** Single image upload for insight cover photos and author avatars — any signed-in user */
  imageUploader: f({ image: { maxFileSize: "4MB", maxFileCount: 1 } })
    .middleware(async () => {
      const session = await requireAuthenticated()
      return { userId: session.sub }
    })
    .onUploadComplete(async ({ file }) => {
      return { url: file.ufsUrl }
    }),

  /** Document upload (resumes, cover letters) — used by public career applicants, intentionally unauthenticated.
   *  Abuse is bounded by the 8 MB cap, the file-type whitelist, and a per-IP
   *  cap (a real applicant uploads a CV and maybe a cover letter). */
  documentUploader: f({
    pdf: { maxFileSize: "8MB", maxFileCount: 1 },
    "application/msword": { maxFileSize: "8MB", maxFileCount: 1 },
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { maxFileSize: "8MB", maxFileCount: 1 },
  })
    .middleware(async ({ req }) => {
      const r = rateLimit({ key: `document-upload:${getClientIp(req)}`, limit: 10, windowMs: 60 * 60_000 })
      if (!r.allowed) throw new UploadThingError("Too many uploads — please try again later.")
      return {}
    })
    .onUploadComplete(async ({ file }) => {
      const scan = await scanUpload(file, "documentUploader", null)
      return { url: file.ufsUrl, scan }
    }),

  /** Project submissions — any signed-in student uploading their own work.
   *  Needed as its own endpoint because pdfUploader is staff-only (a student
   *  would be rejected by its middleware) and documentUploader is deliberately
   *  unauthenticated and single-file for public job applicants. */
  projectUploader: f({
    pdf:   { maxFileSize: "16MB", maxFileCount: 5 },
    image: { maxFileSize: "8MB",  maxFileCount: 5 },
    text:  { maxFileSize: "4MB",  maxFileCount: 5 },
    "application/msword": { maxFileSize: "16MB", maxFileCount: 5 },
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { maxFileSize: "16MB", maxFileCount: 5 },
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": { maxFileSize: "16MB", maxFileCount: 5 },
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": { maxFileSize: "16MB", maxFileCount: 5 },
    "application/zip": { maxFileSize: "32MB", maxFileCount: 3 },
  })
    .middleware(async () => {
      const session = await requireAuthenticated()
      return { userId: session.sub }
    })
    .onUploadComplete(async ({ file, metadata }) => {
      const scan = await scanUpload(file, "projectUploader", metadata.userId)
      return { url: file.ufsUrl, name: file.name, size: file.size, scan }
    }),

  /** In-lesson assignment files: one PDF or Word document. UploadThing rejects
   *  any other type here, before the file is stored. Its size limits must be
   *  powers of two, so it caps at 16 MB; the 10 MB rule (lib/assignment-files.ts)
   *  is applied by the form before upload and by the submission API, which
   *  checks the stored file's real type and size. */
  assignmentUploader: f({
    pdf: { maxFileSize: "16MB", maxFileCount: 1 },
    "application/msword": { maxFileSize: "16MB", maxFileCount: 1 },
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { maxFileSize: "16MB", maxFileCount: 1 },
  })
    .middleware(async () => {
      const session = await requireAuthenticated()
      return { userId: session.sub }
    })
    .onUploadComplete(async ({ file, metadata }) => {
      const scan = await scanUpload(file, "assignmentUploader", metadata.userId)
      return { url: file.ufsUrl, name: file.name, size: file.size, scan }
    }),

  /** PDF upload for lesson content blocks — admin or instructor only */
  pdfUploader: f({ pdf: { maxFileSize: "32MB", maxFileCount: 1 } })
    .middleware(async () => {
      const session = await requireStaff()
      return { userId: session.sub }
    })
    .onUploadComplete(async ({ file }) => {
      return { url: file.ufsUrl, name: file.name, size: file.size }
    }),
} satisfies FileRouter

export type OurFileRouter = typeof ourFileRouter
