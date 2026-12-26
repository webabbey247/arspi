import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiRole } from "@/lib/guard"
import { db } from "@/lib/db"
import { getProgramBySlug } from "@/services/program.service"
import { findAssignment, validateSubmission, submitAssignment, verifyStoredDocument } from "@/services/assignment.service"
import { collectLessonIds, getProgress, isLessonUnlocked, setLessonCompletion } from "@/services/lesson-progress.service"
import { getCurrentVersion, getVersionById } from "@/services/rubric.service"
import { learnerPreview, releasedMarks } from "@/services/rubric-marking.service"
import type { AssignmentSubmission } from "@prisma/client"
import { isUploadThingUrl } from "@/lib/upload-url"
import { checkSubmittedFiles } from "@/services/file-scan.service"
import { courseAccessError, hasCourseAccess } from "@/lib/enrollment-access"

type Context = { params: Promise<{ slug: string; blockId: string }> }

const bodySchema = z.object({
  text:    z.string().max(20000).optional(),
  linkUrl: z.string().max(2000).optional(),
  files:   z.array(z.object({
    url:  z.string().url().refine(isUploadThingUrl, "Upload the file here rather than linking to it."),
    name: z.string().min(1).max(255),
    size: z.number().int().min(0).optional(),
  })).max(1, "Attach one file only.").optional(),
})

/** The learner's view of a submission. Built field by field so the marker's
 *  unreleased draft (`markingDraft`) can never reach the browser. */
function forLearner(s: AssignmentSubmission | null) {
  if (!s) return null
  return {
    id: s.id, text: s.text, linkUrl: s.linkUrl, files: s.files,
    status: s.status, feedback: s.feedback, points: s.points,
    gradeBand: s.gradeBand,
    marks: releasedMarks(s),
    submittedAt: s.submittedAt.toISOString(),
    gradedAt: s.gradedAt?.toISOString() ?? null,
  }
}

/** The rubric to show alongside a submission: the exact version the work was
 *  marked against once marks are released, otherwise the current version if
 *  the author lets learners see it before submitting. */
async function rubricFor(rubricId: string | null, s: AssignmentSubmission | null) {
  if (s && releasedMarks(s) && s.rubricVersionId) {
    const marked = await getVersionById(s.rubricVersionId)
    if (marked) return marked
  }
  return rubricId ? learnerPreview(await getCurrentVersion(rubricId)) : null
}

async function enrolled(slug: string, userId: string) {
  const program = await getProgramBySlug(slug)
  if (!program) return { error: NextResponse.json({ error: "Program not found." }, { status: 404 }) }
  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId: program.id } },
  })
  if (!hasCourseAccess(enrollment)) return { error: NextResponse.json({ error: courseAccessError(enrollment) }, { status: 403 }) }
  return { program }
}

/** GET — the student's own submission for this assignment, if any. */
export async function GET(_req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("USER")
    if (!guard.ok) return guard.response
    const { session } = guard

    const { slug, blockId } = await params
    const found = await enrolled(slug, session.sub)
    if ("error" in found) return found.error

    const submission = await db.assignmentSubmission.findUnique({
      where: { userId_blockId: { userId: session.sub, blockId } },
    })
    const assignment = findAssignment(found.program.curriculum, blockId)
    const rubric = await rubricFor(assignment?.rubricId ?? null, submission)
    return NextResponse.json({ submission: forLearner(submission), rubric })
  } catch (error) {
    console.error("[GET .../assignments/[blockId]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** PUT — submit or resubmit. The block's own `submissionType` decides what is
 *  acceptable, read from the stored curriculum rather than from the client. */
export async function PUT(req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("USER")
    if (!guard.ok) return guard.response
    const { session } = guard

    const { slug, blockId } = await params
    const found = await enrolled(slug, session.sub)
    if ("error" in found) return found.error
    const { program } = found

    const assignment = findAssignment(program.curriculum, blockId)
    if (!assignment) {
      return NextResponse.json({ error: "Assignment not found in this program." }, { status: 404 })
    }

    const parsed = bodySchema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input." }, { status: 400 })
    }

    const invalid = validateSubmission(assignment, parsed.data)
    if (invalid) return NextResponse.json({ error: invalid }, { status: 400 })

    if (assignment.submissionType === "file") {
      const url = parsed.data.files![0].url
      const bad = await checkSubmittedFiles([url]) ?? await verifyStoredDocument(url)
      if (bad) return NextResponse.json({ error: bad }, { status: 400 })
    }

    const result = await submitAssignment(session.sub, program.id, assignment, parsed.data)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 409 })

    // Handing the work in completes the lesson it sits in, so "Next" opens
    // without a separate "Mark as complete". Only while the lesson is
    // unlocked, the same rule the lesson-completion route applies.
    const progress = await getProgress(session.sub, program.id)
    let completedIds = progress.completedIds
    let certificate: { id: string; verifyCode: string } | null = null
    if (
      assignment.lessonId &&
      !completedIds.includes(assignment.lessonId) &&
      isLessonUnlocked(program.curriculum, assignment.lessonId, new Set(progress.completedIds), new Set(progress.passedQuizIds))
    ) {
      const done = await setLessonCompletion(
        session.sub, program.id, assignment.lessonId, true,
        collectLessonIds(program.curriculum), progress.completedIds,
      )
      completedIds = done.completedIds
      certificate  = done.certificate
    }
    const enrollment = await db.enrollment.findUnique({
      where:  { userId_courseId: { userId: session.sub, courseId: program.id } },
      select: { status: true, completedAt: true, accessEndsAt: true },
    })

    return NextResponse.json({
      submission: forLearner(result.submission),
      completedIds,
      certificate,
      enrollment: enrollment
        ? { status: enrollment.status, completedAt: enrollment.completedAt?.toISOString() ?? null }
        : null,
    })
  } catch (error) {
    console.error("[PUT .../assignments/[blockId]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
