import { NextRequest, NextResponse } from "next/server"
import { requireStaff } from "@/lib/guard"
import { db } from "@/lib/db"
import { getCurrentVersions, getVersionsById } from "@/services/rubric.service"
import { personName } from "@/lib/person"

/** GET /api/instructor/submissions — the project grading queue.
 *
 *  requireApiRole() is an exact role match, so it can't express
 *  "instructor OR admin". Checked inline instead. An instructor sees only
 *  their own programmes; an admin sees everything. */
export async function GET(req: NextRequest) {
  try {
    const guard = await requireStaff()
    if (!guard.ok) return guard.response
    const { session } = guard

    const status = req.nextUrl.searchParams.get("status")
    const statuses = status === "all"
      ? (["SUBMITTED", "GRADED", "CHANGES_REQUESTED"] as const)
      : (["SUBMITTED"] as const)

    const submissions = await db.assessmentAttempt.findMany({
      where: {
        voided: false,
        status: { in: [...statuses] },
        assessment: {
          kind: "PROJECT",
          ...(session.role === "INSTRUCTOR" && { course: { instructorId: session.sub } }),
        },
      },
      include: {
        assessment: { select: { id: true, title: true, rubric: true, rubricId: true, course: { select: { id: true, title: true, slug: true, componentPassMark: true } } } },
        user:       { select: { id: true, email: true, profile: { select: { firstName: true, lastName: true } } } },
      },
      orderBy: { submittedAt: "asc" },
      take: 100,
    })

    const current = await getCurrentVersions(
      submissions.map(s => s.assessment.rubricId).filter((x): x is string => !!x),
    )
    const pinned = await getVersionsById(
      submissions.map(s => s.rubricVersionId).filter((x): x is string => !!x),
    )
    const rubrics = { ...pinned, ...Object.fromEntries(Object.values(current).map(v => [v.id, v])) }

    return NextResponse.json({
      rubrics,
      submissions: submissions.map(s => ({
        id: s.id, attemptNo: s.attemptNo, status: s.status,
        files: s.files, note: s.note,
        score: s.score, maxScore: s.maxScore, passed: s.passed,
        rubricScores: s.rubricScores, feedback: s.feedback,
        // Pinned version if marking has started, else the rubric's current one.
        rubricVersionId: s.rubricVersionId
          ?? (s.assessment.rubricId ? current[s.assessment.rubricId]?.id ?? null : null),
        rubricMarks:  s.rubricMarks,
        gradeBand:    s.gradeBand,
        markingDraft: s.markingDraft,
        submittedAt: s.submittedAt?.toISOString() ?? null,
        gradedAt:    s.gradedAt?.toISOString() ?? null,
        assessment:  s.assessment,
        student: {
          id: s.user.id,
          name: personName(s.user),
          email: s.user.email,
        },
      })),
    })
  } catch (error) {
    console.error("[GET /api/instructor/submissions]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
