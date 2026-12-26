import "server-only"
import { db } from "@/lib/db"
import { lessonTakesSubmission, type CurriculumChapter } from "@/services/lesson-progress.service"
import { collectAssignments } from "@/services/assignment.service"

import type { FinishInfo } from "@/lib/finish-state"
import type { EnrollmentStatus } from "@/lib/enrollment-status"
export type { FinishState, FinishInfo } from "@/lib/finish-state"

/**
 * Where a learner stands at the end of a programme, beyond "x% of lessons".
 * Reaching 100% of lessons is not the same as finishing: marked work may be
 * missing, waiting for a facilitator, or below the pass mark. See
 * lib/finish-state.ts for the states.
 */
export type FinishInput = {
  courseId:       string
  status:         EnrollmentStatus
  curriculum:     unknown
  gradingEnabled: boolean
  completedIds:   string[]
}

export async function getFinishStates(userId: string, items: FinishInput[]): Promise<Map<string, FinishInfo>> {
  const out = new Map<string, FinishInfo>()
  const courseIds = items.map(i => i.courseId)
  if (courseIds.length === 0) return out

  const [submissions, attempts, grades] = await Promise.all([
    db.assignmentSubmission.findMany({
      where:  { userId, courseId: { in: courseIds } },
      select: { courseId: true, blockId: true, status: true },
    }),
    db.assessmentAttempt.findMany({
      where:  { userId, voided: false, status: { in: ["SUBMITTED", "CHANGES_REQUESTED"] }, assessment: { courseId: { in: courseIds } } },
      select: { status: true, assessment: { select: { courseId: true } } },
    }),
    db.courseGrade.findMany({
      where:  { userId, courseId: { in: courseIds } },
      select: { courseId: true, passed: true },
    }),
  ])

  for (const item of items) {
    if (item.status === "COMPLETED") {
      out.set(item.courseId, { state: "completed", lessonId: null })
      continue
    }

    // Lessons that hold an assignment are finished by handing the work in,
    // which the checks below cover; every other lesson must be complete.
    const lessons = (Array.isArray(item.curriculum) ? item.curriculum as CurriculumChapter[] : [])
      .flatMap(c => c.lessons ?? [])
      .filter(l => !!l?.id)
    const teaching    = lessons.filter(l => !lessonTakesSubmission(l))
    const lessonsDone = lessons.length > 0 && teaching.every(l => item.completedIds.includes(l.id!))
    if (!lessonsDone) {
      out.set(item.courseId, { state: "in_progress", lessonId: null })
      continue
    }

    const subs     = new Map(submissions.filter(s => s.courseId === item.courseId).map(s => [s.blockId, s.status]))
    const myTries  = attempts.filter(a => a.assessment.courseId === item.courseId)
    const work     = collectAssignments(item.curriculum).filter(a => a.submissionType !== "none")

    const returned = work.find(a => subs.get(a.blockId) === "RETURNED")
    if (returned || myTries.some(a => a.status === "CHANGES_REQUESTED")) {
      out.set(item.courseId, { state: "not_passed", lessonId: returned?.lessonId || null })
      continue
    }

    const missing = work.find(a => !subs.has(a.blockId))
    if (missing) {
      out.set(item.courseId, { state: "submit_work", lessonId: missing.lessonId || null })
      continue
    }

    if (work.some(a => subs.get(a.blockId) === "SUBMITTED") || myTries.some(a => a.status === "SUBMITTED")) {
      out.set(item.courseId, { state: "awaiting_marking", lessonId: null })
      continue
    }

    // Everything is marked and nothing was handed back, yet the course isn't
    // complete: the overall or a component mark is below the pass rule.
    const passed = grades.find(g => g.courseId === item.courseId)?.passed ?? false
    out.set(item.courseId, {
      state: item.gradingEnabled && !passed ? "not_passed" : "in_progress",
      lessonId: null,
    })
  }
  return out
}
