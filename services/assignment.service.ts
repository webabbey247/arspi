import "server-only"
import { db } from "@/lib/db"
import { Prisma } from "@prisma/client"
import { notifySafely } from "@/services/notification.service"
import { notifyMarked, notifySubmission } from "@/services/notification-events.service"
import {
  ASSIGNMENT_MAX_BYTES, ASSIGNMENT_SIZE_ERROR, ASSIGNMENT_TYPE_ERROR,
  hasAllowedExtension, isAllowedMime,
} from "@/lib/assignment-files"

export type SubmissionFile = { url: string; name: string; size?: number }

/** The shape an assignment block takes inside Course.curriculum. */
export type AssignmentBlockShape = {
  id?: string
  type?: string
  title?: string
  instructions?: string
  submissionType?: "text" | "file" | "link" | "none"
  dueInDays?: string
  points?: string
  /** Library rubric this assignment is marked against, if any. */
  rubricId?: string
  /** This block is the programme's final project: its mark forms the
   *  project half of the course grade. */
  isFinalProject?: boolean
}

export type LocatedAssignment = {
  blockId:     string
  blockTitle:  string
  lessonId:    string
  lessonTitle: string
  chapterTitle: string
  submissionType: "text" | "file" | "link" | "none"
  points: number | null
  rubricId: string | null
  isFinalProject: boolean
}

/** An assignment that produces a mark: it takes a submission and has points
 *  or a rubric. Only these can count towards a course grade. */
export function isMarkedAssignment(a: LocatedAssignment): boolean {
  return a.submissionType !== "none" && (a.points !== null || a.rubricId !== null)
}

/** Walks the curriculum JSON and returns every assignment block in order.
 *
 *  Assignments live inside the lesson blocks array, so there is no table to
 *  join — anything that needs to know "which assignments does this course
 *  have" has to read the JSON, and this is the one place that does it. */
export function collectAssignments(curriculum: unknown): LocatedAssignment[] {
  if (!Array.isArray(curriculum)) return []
  const out: LocatedAssignment[] = []

  for (const rawChapter of curriculum) {
    const chapter = rawChapter as { title?: string; lessons?: unknown[] }
    for (const rawLesson of chapter?.lessons ?? []) {
      const lesson = rawLesson as { id?: string; title?: string; blocks?: unknown[] }
      for (const rawBlock of lesson?.blocks ?? []) {
        const b = rawBlock as AssignmentBlockShape
        if (b?.type !== "assignment" || !b.id) continue
        const pts = Number(b.points)
        out.push({
          blockId:        b.id,
          blockTitle:     b.title?.trim() || "Untitled assignment",
          lessonId:       lesson?.id ?? "",
          lessonTitle:    lesson?.title ?? "Untitled lesson",
          chapterTitle:   chapter?.title ?? "Untitled chapter",
          submissionType: b.submissionType ?? "none",
          points:         Number.isFinite(pts) && pts > 0 ? pts : null,
          rubricId:       typeof b.rubricId === "string" && b.rubricId ? b.rubricId : null,
          isFinalProject: b.isFinalProject === true,
        })
      }
    }
  }
  return out
}

export function findAssignment(curriculum: unknown, blockId: string): LocatedAssignment | null {
  return collectAssignments(curriculum).find(a => a.blockId === blockId) ?? null
}

/** Validates a submission against what the block actually asks for.
 *  Returns an error string, or null when it is acceptable. */
export function validateSubmission(
  assignment: LocatedAssignment,
  body: { text?: string; linkUrl?: string; files?: SubmissionFile[] },
): string | null {
  switch (assignment.submissionType) {
    case "none":
      // Nothing to hand in — the block is instructions only.
      return "This assignment doesn't take a submission."
    case "text":
      return body.text?.trim() ? null : "Write your response before submitting."
    case "link":
      if (!body.linkUrl?.trim()) return "Add the link to your work."
      try {
        const u = new URL(body.linkUrl.trim())
        return u.protocol === "http:" || u.protocol === "https:" ? null : "That link needs to start with http:// or https://."
      } catch {
        return "That doesn't look like a valid link."
      }
    case "file": {
      const files = body.files ?? []
      if (files.length === 0) return "Attach your file before submitting."
      if (files.length > 1)   return "Attach one file only. Remove the others and submit again."
      if (!hasAllowedExtension(files[0].name)) return ASSIGNMENT_TYPE_ERROR
      if ((files[0].size ?? 0) > ASSIGNMENT_MAX_BYTES) return ASSIGNMENT_SIZE_ERROR
      return null
    }
    default:
      return "Unknown submission type."
  }
}

/** Checks the stored file itself rather than what the browser said about it:
 *  reads the first bytes with a ranged request, which also reports the real
 *  total size and content type. PDF files start with "%PDF", .doc files with
 *  the OLE signature and .docx files with a zip header. */
export async function verifyStoredDocument(url: string): Promise<string | null> {
  let res: Response
  try {
    res = await fetch(url, {
      headers: { Range: "bytes=0-7" },
      cache:   "no-store",
      signal:  AbortSignal.timeout(10_000),
    })
  } catch {
    return "We couldn't check your file just now. Please try submitting again."
  }
  if (res.status !== 206 && res.status !== 200) {
    return "Your file could not be found. Please upload it again."
  }

  const type  = res.headers.get("content-type") ?? ""
  const range = res.headers.get("content-range")           // "bytes 0-7/291700"
  const total = range ? Number(range.split("/")[1]) : Number(res.headers.get("content-length"))
  const head  = new Uint8Array(await res.arrayBuffer()).slice(0, 8)

  if (Number.isFinite(total) && total > ASSIGNMENT_MAX_BYTES) return ASSIGNMENT_SIZE_ERROR

  const startsWith = (...bytes: number[]) => bytes.every((b, i) => head[i] === b)
  const looksLikeDocument =
    startsWith(0x25, 0x50, 0x44, 0x46) ||                         // %PDF
    startsWith(0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1) ||   // .doc (OLE)
    startsWith(0x50, 0x4B, 0x03, 0x04)                              // .docx (zip)
  if (!looksLikeDocument) return ASSIGNMENT_TYPE_ERROR
  if (type && !isAllowedMime(type) && !type.startsWith("application/octet-stream")) return ASSIGNMENT_TYPE_ERROR
  return null
}

/** Creates or replaces a student's submission for one assignment block.
 *
 *  Upserts rather than appending: an assignment has one current answer, and a
 *  resubmission after feedback replaces it. Resubmitting moves the row back to
 *  SUBMITTED so it re-enters the reviewer's queue, and clears the previous
 *  grade — stale marks beside new work would be misleading. */
export async function submitAssignment(
  userId: string,
  courseId: string,
  assignment: LocatedAssignment,
  body: { text?: string; linkUrl?: string; files?: SubmissionFile[] },
) {
  const existing = await db.assignmentSubmission.findUnique({
    where: { userId_blockId: { userId, blockId: assignment.blockId } },
  })
  if (existing?.status === "ACCEPTED") {
    return { ok: false as const, error: "This assignment has already been accepted." }
  }

  const data = {
    lessonId:    assignment.lessonId || null,
    lessonTitle: assignment.lessonTitle,
    blockTitle:  assignment.blockTitle,
    text:        body.text?.trim() || null,
    linkUrl:     body.linkUrl?.trim() || null,
    files:       body.files && body.files.length > 0 ? body.files : undefined,
    status:      "SUBMITTED" as const,
    feedback:    null,
    points:      null,
    gradedById:  null,
    gradedAt:    null,
    submittedAt: new Date(),
    // Released rubric marks belong to the work they were given for. A marker's
    // unreleased draft is kept (with the version it was started on) so their
    // progress isn't lost if the learner tweaks the submission mid-marking.
    rubricMarks:     Prisma.DbNull,
    gradeBand:       null,
    rubricVersionId: existing?.markingDraft ? existing.rubricVersionId : null,
    // The highest mark counts: fold the outgoing mark into the best-so-far
    // before clearing it, so the grade doesn't drop while this resubmission
    // waits to be marked.
    scorePct:        null,
    priorBestPct:    existing && (existing.priorBestPct !== null || existing.scorePct !== null)
      ? Math.max(existing.priorBestPct ?? 0, existing.scorePct ?? 0)
      : null,
  }

  const submission = await db.assignmentSubmission.upsert({
    where:  { userId_blockId: { userId, blockId: assignment.blockId } },
    create: { userId, courseId, blockId: assignment.blockId, ...data },
    update: data,
  })
  notifySafely(() => notifySubmission({
    userId, courseId, itemTitle: assignment.blockTitle, kind: "assignment", resubmitted: !!existing,
  }))
  return { ok: true as const, submission }
}

/** Reviewer decision. `accept` closes it; otherwise it goes back for another go. */
export async function reviewAssignment(
  graderId: string,
  submissionId: string,
  input: { accept: boolean; feedback?: string; points?: number | null },
  /** The block's maximum, to store the mark as a % for the course grade. */
  maxPoints: number | null = null,
) {
  const existing = await db.assignmentSubmission.findUnique({ where: { id: submissionId } })
  if (!existing) return { ok: false as const, error: "Submission not found." }

  const submission = await db.assignmentSubmission.update({
    where: { id: submissionId },
    data: {
      status:     input.accept ? "ACCEPTED" : "RETURNED",
      feedback:   input.feedback?.trim() || null,
      points:     input.points ?? null,
      scorePct:   input.points != null && maxPoints ? Math.min(100, (input.points / maxPoints) * 100) : null,
      gradedById: graderId,
      gradedAt:   new Date(),
    },
  })
  notifySafely(() => notifyMarked({
    userId: submission.userId, courseId: submission.courseId,
    itemTitle: submission.blockTitle ?? "Assignment",
    outcome: input.accept ? "accepted" : "returned",
    scoreText: input.points != null && maxPoints ? `${input.points}/${maxPoints}` : undefined,
  }))
  return { ok: true as const, submission }
}

/** Every submission a student has made in one course, keyed by block id. */
export async function getSubmissionsForStudent(userId: string, courseId: string) {
  const rows = await db.assignmentSubmission.findMany({ where: { userId, courseId } })
  return new Map(rows.map(r => [r.blockId, r]))
}
