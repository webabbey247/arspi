import { NextRequest, NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { db } from "@/lib/db"
import { getProgramBySlug } from "@/services/program.service"
import { attemptBlockFor, parseQuestions, parseRubric } from "@/services/assessment.service"
import { collectAssignments, isMarkedAssignment } from "@/services/assignment.service"
import { getCurrentVersions, getVersionsById } from "@/services/rubric.service"
import { learnerPreview, releasedMarks } from "@/services/rubric-marking.service"
import { courseAccessError, hasCourseAccess } from "@/lib/enrollment-access"

type Context = { params: Promise<{ slug: string }> }

/** GET /api/student/programs/[slug]/assessments — the student's assessment
 *  board: what exists, how they've done, and whether they can sit it now.
 *
 *  Deliberately never returns `questions` or `correctIndex`. The only path
 *  that serves question text is starting an attempt, which serves a pinned,
 *  answer-stripped copy. */
export async function GET(_req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("USER")
    if (!guard.ok) return guard.response
    const { session } = guard

    const { slug } = await params
    const program = await getProgramBySlug(slug)
    if (!program) return NextResponse.json({ error: "Program not found." }, { status: 404 })

    const enrollment = await db.enrollment.findUnique({
      where: { userId_courseId: { userId: session.sub, courseId: program.id } },
    })
    if (!hasCourseAccess(enrollment)) return NextResponse.json({ error: courseAccessError(enrollment) }, { status: 403 })

    const [assessments, attempts, grade] = await Promise.all([
      db.assessment.findMany({ where: { courseId: program.id }, orderBy: [{ kind: "asc" }, { orderIndex: "asc" }] }),
      db.assessmentAttempt.findMany({
        where:   { userId: session.sub, assessment: { courseId: program.id } },
        orderBy: { attemptNo: "asc" },
      }),
      db.courseGrade.findUnique({ where: { userId_courseId: { userId: session.sub, courseId: program.id } } }),
    ])

    // Library rubrics: the current version (for "how you'll be marked", only
    // when the author allows it) and every version a released mark used.
    const [currentRubrics, markedVersions] = await Promise.all([
      getCurrentVersions(assessments.map(a => a.rubricId).filter((x): x is string => !!x)),
      getVersionsById(
        attempts.filter(t => releasedMarks(t)).map(t => t.rubricVersionId).filter((x): x is string => !!x),
      ),
    ])

    const rows = await Promise.all(assessments.map(async a => {
      const mine    = attempts.filter(t => t.assessmentId === a.id)
      const counted = mine.filter(t => !t.voided)
      const scored  = counted.filter(t => t.maxScore && t.maxScore > 0)
      const bestPct = scored.length > 0
        ? Math.max(...scored.map(t => ((t.score ?? 0) / (t.maxScore ?? 1)) * 100))
        : null
      // Evaluated from the attempts already loaded — no per-assessment queries.
      const blocked = attemptBlockFor(a, program, mine, true)

      return {
        id:        a.id,
        kind:      a.kind,
        title:     a.title,
        chapterId: a.chapterId,
        instructions: a.instructions,
        // Counts only — never the questions themselves.
        questionCount: a.kind === "CHAPTER_QUIZ"
          ? (a.drawCount ?? parseQuestions(a.questions).length)
          : null,
        // A library rubric replaces the legacy criterion list.
        rubric: a.kind === "PROJECT" && !a.rubricId ? parseRubric(a.rubric) : null,
        rubricDetail: a.kind === "PROJECT" && a.rubricId
          ? learnerPreview(currentRubrics[a.rubricId] ?? null)
          : null,
        attemptsUsed: counted.length,
        bestPct:      bestPct === null ? null : Math.round(bestPct * 100) / 100,
        passed:       counted.some(t => t.passed),
        canAttempt:   blocked === null,
        blocked,
        attempts: mine.map(t => ({
          id: t.id, attemptNo: t.attemptNo, status: t.status, voided: t.voided,
          score: t.score, maxScore: t.maxScore, passed: t.passed, feedback: t.feedback,
          // Released marks only — the marker's draft is never selected here.
          gradeBand: t.gradeBand,
          marks: releasedMarks(t),
          rubricVersionId: releasedMarks(t) ? t.rubricVersionId : null,
          submittedAt: t.submittedAt?.toISOString() ?? null,
          gradedAt:    t.gradedAt?.toISOString() ?? null,
        })),
      }
    }))

    // Assignments that count towards the grade: module assignments when the
    // programme turns them on, plus any block flagged as the final project.
    // Only released marks are shown — highest of this and earlier attempts.
    const marked = collectAssignments(program.curriculum).filter(isMarkedAssignment)
    const counted = marked.filter(a => a.isFinalProject || program.assignmentsInCoursework)
    const subs = counted.length > 0
      ? await db.assignmentSubmission.findMany({
          where:  { userId: session.sub, courseId: program.id, blockId: { in: counted.map(a => a.blockId) } },
          // rubricMarks is the released marking only; the marker's unreleased
          // draft (markingDraft) is never selected here.
          select: {
            blockId: true, status: true, scorePct: true, priorBestPct: true,
            rubricMarks: true, rubricVersionId: true, gradeBand: true, feedback: true, gradedAt: true,
          },
        })
      : []
    const subBy = new Map(subs.map(s => [s.blockId, s]))
    const assignmentItems = counted.map(a => {
      const s = subBy.get(a.blockId)
      const best = s && (s.scorePct !== null || s.priorBestPct !== null)
        ? Math.round(Math.max(s.scorePct ?? 0, s.priorBestPct ?? 0) * 10) / 10
        : null
      const marks = s ? releasedMarks(s) : null
      return {
        blockId: a.blockId, lessonId: a.lessonId || null,
        title: a.blockTitle, chapterTitle: a.chapterTitle,
        half: a.isFinalProject ? "project" as const : "coursework" as const,
        status: s?.status ?? null, bestPct: best,
        // The marker's released rubric marks and comments, and any written
        // feedback, so learners find them here as well as in the lesson.
        marks,
        rubricVersionId: marks ? s!.rubricVersionId : null,
        gradeBand: s?.gradeBand ?? null,
        feedback:  s?.feedback?.trim() ? s.feedback : null,
        gradedAt:  s?.gradedAt?.toISOString() ?? null,
      }
    })
    // Every rubric version an assignment was marked against, alongside the
    // ones the graded assessments used.
    const assignmentVersions = await getVersionsById(
      assignmentItems.map(i => i.rubricVersionId).filter((x): x is string => !!x),
    )

    return NextResponse.json({
      assignmentItems,
      assignmentsInCoursework: program.assignmentsInCoursework,
      gradingEnabled: program.gradingEnabled,
      policy: {
        quizWeight:    program.quizWeight,
        projectWeight: program.projectWeight,
        passMark:      program.passMark,
        componentPassMark:       program.componentPassMark,
        maxQuizAttempts:         program.maxQuizAttempts,
        attemptCooldownHours:    program.attemptCooldownHours,
        maxProjectResubmissions: program.maxProjectResubmissions,
      },
      assessments: rows,
      rubricVersions: { ...markedVersions, ...assignmentVersions },
      grade: grade ?? null,
    })
  } catch (error) {
    console.error("[GET /api/student/programs/[slug]/assessments]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
