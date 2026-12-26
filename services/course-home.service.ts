import "server-only"
import { db } from "@/lib/db"
import { getProgramBySlug } from "@/services/program.service"
import {
  isChapterComplete, isLessonComplete, moduleLessonsDone, readModulesDoneAt,
  type CurriculumChapter, type CurriculumLesson,
} from "@/services/lesson-progress.service"
import { getFinishStates } from "@/services/finish-state.service"
import { estimateLessonMinutes, curriculumMinutes } from "@/lib/lesson-duration"
import { programHref } from "@/lib/finish-state"
import { submissionBlock } from "@/lib/curriculum-progress"
import { courseAccessError, hasCourseAccess } from "@/lib/enrollment-access"
import { CANCELLABLE_STATUSES } from "@/lib/enrollment-status"

/**
 * Everything the learner's course home shows, built from the programme and
 * this learner's own progress. Sections with nothing to show come back empty
 * and the page leaves them out.
 */

export type ItemStatus = "not_started" | "in_progress" | "done" | "submitted" | "returned"

export type MapItem = {
  lessonId: string
  kind:     "lesson" | "assignment" | "final"
  title:    string
  minutes:  number
  status:   ItemStatus
  href:     string
}

export type MapModule = {
  id:      string
  number:  number
  title:   string
  status:  "not_started" | "in_progress" | "done"
  locked:  boolean
  /** What must be finished first, when locked. */
  lockedBy: string | null
  items:   MapItem[]
}

export type DueItem = {
  title:      string
  module:     string
  days:       number
  /** ISO date the work is due, once the module's lessons are finished. */
  dueAt:      string | null
  /** The module's lessons are finished but the date wasn't recorded (before
   *  dates were kept). */
  moduleDone: boolean
  status:     "open" | "submitted" | "returned" | "accepted"
  submittedAt: string | null
  overdue:    boolean
  href:       string
}

export type Mark = {
  title:     string
  pct:       number
  gradeBand: string | null
  status:    "accepted" | "returned" | "graded"
  at:        string
}

export type CourseHomeData = {
  slug:        string
  title:       string
  tagline:     string | null
  thumbnail:   string | null
  welcomeNote: string | null
  about: {
    overview:   string | null
    duration:   string | null
    format:     string | null
    contentMinutes: number
    modules:    number
    lessons:    number
    objectives: string[]
  }
  map:  MapModule[]
  pass: {
    gradingEnabled:    boolean
    quizWeight:        number
    projectWeight:     number
    passMark:          number
    componentPassMark: number
    /** Shown only when the course has graded quizzes / project assessments. */
    maxQuizAttempts:         number | null
    maxProjectResubmissions: number | null
  }
  due:  DueItem[]
  progress: {
    pct:          number
    lessonsDone:  number
    lessonsTotal: number
    marks:        Mark[]
    grade:        { finalMarks: number; passMark: number; passed: boolean } | null
    feedbackHref: string
  }
  facilitators: { name: string; title: string | null; imageUrl: string | null }[]
  faqs: { q: string; a: string }[]
  cta: {
    label: string
    href:  string
    hint:  string | null
  }
  certificate: { verifyCode: string } | null
  completed:   boolean
  /** The learner may still cancel (and, if eligible, withdraw). */
  cancellable: boolean
}

type Lesson = CurriculumLesson & { blocks?: AssignmentLike[] | null }
type AssignmentLike = {
  id?: string; type?: string; title?: string; dueInDays?: string
  submissionType?: string; isFinalProject?: boolean
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && v.trim() !== "") : []
}

const assignmentOf = (lesson: Lesson): AssignmentLike | null => submissionBlock(lesson)

export type CourseHomeResult =
  | { ok: true; data: CourseHomeData }
  | { ok: false; reason: "not-found" | "not-enrolled" }
  | { ok: false; reason: "no-access"; message: string; title: string }

export async function getCourseHome(userId: string, slug: string): Promise<CourseHomeResult> {
  const program = await getProgramBySlug(slug)
  if (!program) return { ok: false, reason: "not-found" }

  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId: program.id } },
  })
  if (!enrollment || enrollment.status === "DROPPED") return { ok: false, reason: "not-enrolled" }
  // Pending review, declined, cancelled or past the access period.
  if (!hasCourseAccess(enrollment)) {
    return { ok: false, reason: "no-access", message: courseAccessError(enrollment)!, title: program.title }
  }

  const [row, submissions, grade, certificate, assessments] = await Promise.all([
    db.lessonProgress.findUnique({ where: { userId_courseId: { userId, courseId: program.id } } }),
    db.assignmentSubmission.findMany({
      where:  { userId, courseId: program.id },
      select: { blockId: true, blockTitle: true, status: true, scorePct: true, gradeBand: true, submittedAt: true, gradedAt: true },
    }),
    db.courseGrade.findUnique({ where: { userId_courseId: { userId, courseId: program.id } } }),
    db.certificate.findUnique({ where: { userId_courseId: { userId, courseId: program.id } }, select: { verifyCode: true } }),
    db.assessment.findMany({
      where:  { courseId: program.id },
      select: {
        kind: true, title: true,
        attempts: {
          where:   { userId, voided: false, status: "GRADED" },
          select:  { score: true, maxScore: true, gradedAt: true },
          orderBy: { gradedAt: "desc" },
          take:    1,
        },
      },
    }),
  ])

  const completedIds = new Set(Array.isArray(row?.completedIds) ? row!.completedIds as string[] : [])
  const passedQuiz   = new Set(Array.isArray(row?.passedQuizIds) ? row!.passedQuizIds as string[] : [])
  const stamps       = readModulesDoneAt(row?.modulesDoneAt)
  const lastLessonId = row?.lastLessonId ?? null
  const subByBlock   = new Map(submissions.map(s => [s.blockId, s]))
  const completed    = enrollment.status === "COMPLETED"

  const chapters = (Array.isArray(program.curriculum) ? program.curriculum as CurriculumChapter[] : [])
    .filter(c => c && Array.isArray(c.lessons))
  const learn = (lessonId: string) => programHref(slug, { lessonId })

  // ── Course map ──────────────────────────────────────────────────────────
  const map: MapModule[] = chapters.map((chapter, ci) => {
    const firstOpenBefore = chapters.slice(0, ci).find(c => !isChapterComplete(c, completedIds, passedQuiz))
    const items: MapItem[] = (chapter.lessons ?? [])
      .filter((l): l is Lesson & { id: string } => !!l?.id)
      .map(lesson => {
        const work = assignmentOf(lesson)
        let status: ItemStatus
        if (work) {
          const sub = subByBlock.get(work.id!)
          status = !sub
            ? (lesson.id === lastLessonId ? "in_progress" : "not_started")
            : sub.status === "ACCEPTED" ? "done" : sub.status === "RETURNED" ? "returned" : "submitted"
        } else if (isLessonComplete(lesson, completedIds, passedQuiz)) {
          status = "done"
        } else {
          const quizIds = (lesson.blocks ?? []).filter(b => b?.type === "quiz" && b.id).map(b => b.id!)
          status = lesson.id === lastLessonId || quizIds.some(id => passedQuiz.has(id)) ? "in_progress" : "not_started"
        }
        return {
          lessonId: lesson.id,
          kind:     work ? (work.isFinalProject ? "final" : "assignment") : "lesson",
          title:    lesson.title,
          minutes:  estimateLessonMinutes(lesson as Parameters<typeof estimateLessonMinutes>[0]),
          status,
          href:     learn(lesson.id),
        } satisfies MapItem
      })
    const allDone = items.length > 0 && items.every(i => i.status === "done" || i.status === "submitted")
    const started = items.some(i => i.status !== "not_started")
    return {
      id:       chapter.id ?? `m${ci}`,
      number:   ci + 1,
      title:    chapter.title,
      status:   allDone ? "done" : started ? "in_progress" : "not_started",
      locked:   !!firstOpenBefore,
      lockedBy: firstOpenBefore ? firstOpenBefore.title : null,
      items,
    }
  })

  // ── What's due ──────────────────────────────────────────────────────────
  const now = Date.now()
  const due: DueItem[] = chapters.flatMap(chapter =>
    (chapter.lessons ?? []).flatMap(rawLesson => {
      const lesson = rawLesson as Lesson
      const work = assignmentOf(lesson)
      const days = Number(work?.dueInDays)
      if (!work || !lesson.id || !Number.isFinite(days) || days <= 0) return []
      const stamp = chapter.id ? stamps[chapter.id] : undefined
      const dueAt = stamp ? new Date(new Date(stamp).getTime() + days * 86_400_000).toISOString() : null
      const sub = subByBlock.get(work.id!)
      const status: DueItem["status"] = !sub ? "open"
        : sub.status === "ACCEPTED" ? "accepted" : sub.status === "RETURNED" ? "returned" : "submitted"
      return [{
        title:       work.title?.trim() || lesson.title,
        module:      chapter.title,
        days,
        dueAt,
        moduleDone:  !!stamp || moduleLessonsDone(chapter, completedIds, passedQuiz),
        status,
        submittedAt: sub ? sub.submittedAt.toISOString() : null,
        overdue:     status === "open" && !!dueAt && new Date(dueAt).getTime() < now,
        href:        learn(lesson.id),
      }]
    }))

  // ── Progress & marks ────────────────────────────────────────────────────
  const allLessons   = chapters.flatMap(c => c.lessons ?? []).filter(l => !!l?.id)
  const lessonsDone  = allLessons.filter(l => {
    const work = assignmentOf(l as Lesson)
    return work ? subByBlock.has(work.id!) : isLessonComplete(l, completedIds, passedQuiz)
  }).length
  const pct = completed ? 100 : allLessons.length > 0 ? Math.round((lessonsDone / allLessons.length) * 100) : 0

  const marks: Mark[] = [
    ...submissions
      .filter(s => s.scorePct !== null && s.gradedAt)
      .map(s => ({
        title: s.blockTitle ?? "Assignment",
        pct: Math.round(s.scorePct!),
        gradeBand: s.gradeBand,
        status: s.status === "RETURNED" ? "returned" as const : "accepted" as const,
        at: s.gradedAt!.toISOString(),
      })),
    ...assessments.flatMap(a => a.attempts
      .filter(t => t.maxScore && t.maxScore > 0 && t.gradedAt)
      .map(t => ({
        title: a.title,
        pct: Math.round(((t.score ?? 0) / t.maxScore!) * 100),
        gradeBand: null,
        status: "graded" as const,
        at: t.gradedAt!.toISOString(),
      }))),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 4)

  // ── Main button ─────────────────────────────────────────────────────────
  const firstLesson = map.flatMap(m => m.items)[0] ?? null
  const finish = (await getFinishStates(userId, [{
    courseId: program.id, status: enrollment.status, curriculum: program.curriculum,
    gradingEnabled: program.gradingEnabled, completedIds: [...completedIds],
  }])).get(program.id)

  const unlocked = map.filter(m => !m.locked).flatMap(m => m.items)
  const lastOpen = lastLessonId ? unlocked.find(i => i.lessonId === lastLessonId) : undefined
  const nextOpen = unlocked.find(i => i.status !== "done" && i.status !== "submitted")
  const nothingStarted = !lastLessonId && completedIds.size === 0 && passedQuiz.size === 0 && submissions.length === 0

  let cta: CourseHomeData["cta"]
  if (completed) {
    cta = { label: "Review the course", href: firstLesson?.href ?? programHref(slug, { learn: true }), hint: "You've passed this course." }
  } else if (finish?.state === "submit_work" && finish.lessonId) {
    cta = { label: "Go to your next submission", href: learn(finish.lessonId), hint: "Every lesson is done. Hand in your remaining work to finish." }
  } else if (finish?.state === "not_passed") {
    cta = finish.lessonId
      ? { label: "Resubmit your work", href: learn(finish.lessonId), hint: "Your facilitator has returned work with feedback." }
      : { label: "View your feedback", href: programHref(slug, { tab: "assessments" }), hint: "Your marks are below the pass rule. See your feedback." }
  } else if (finish?.state === "awaiting_marking") {
    cta = { label: "View your grades", href: programHref(slug, { tab: "assessments" }), hint: "Everything is handed in and waiting to be marked." }
  } else if (nothingStarted || !firstLesson) {
    cta = { label: "Start the course", href: firstLesson?.href ?? programHref(slug, { learn: true }), hint: null }
  } else {
    const target = lastOpen ?? nextOpen ?? firstLesson
    cta = { label: "Continue where you left off", href: target.href, hint: `Next up: ${target.title}` }
  }

  const graded = (kind: "CHAPTER_QUIZ" | "PROJECT") => assessments.some(a => a.kind === kind)

  return {
    ok: true,
    data: {
      slug,
      title:       program.title,
      tagline:     program.tagline,
      thumbnail:   program.thumbnail,
      welcomeNote: program.welcomeNote?.trim() ? program.welcomeNote : null,
      about: {
        overview:   program.overview?.trim() ? program.overview : null,
        duration:   program.duration,
        format:     program.format,
        contentMinutes: curriculumMinutes(program.curriculum),
        modules:    chapters.length,
        lessons:    allLessons.length,
        objectives: strings(program.learningObjectives),
      },
      map,
      pass: {
        gradingEnabled:    program.gradingEnabled,
        quizWeight:        program.quizWeight,
        projectWeight:     program.projectWeight,
        passMark:          program.passMark,
        componentPassMark: program.componentPassMark,
        maxQuizAttempts:         graded("CHAPTER_QUIZ") ? program.maxQuizAttempts : null,
        maxProjectResubmissions: graded("PROJECT") ? program.maxProjectResubmissions : null,
      },
      due,
      progress: {
        pct,
        lessonsDone,
        lessonsTotal: allLessons.length,
        marks,
        grade: grade && marks.length > 0 ? { finalMarks: Math.round(grade.finalMarks), passMark: program.passMark, passed: grade.passed } : null,
        feedbackHref: programHref(slug, { tab: "assessments" }),
      },
      facilitators: (Array.isArray(program.facilitators) ? program.facilitators as { name?: string; title?: string; imageUrl?: string | null }[] : [])
        .filter(f => f?.name)
        .map(f => ({ name: f.name!, title: f.title ?? null, imageUrl: f.imageUrl ?? null })),
      faqs: (Array.isArray(program.faqs) ? program.faqs as { q?: string; a?: string }[] : [])
        .filter(f => f?.q?.trim() && f?.a?.trim())
        .map(f => ({ q: f.q!, a: f.a! })),
      cta,
      certificate,
      completed,
      cancellable: CANCELLABLE_STATUSES.has(enrollment.status),
    },
  }
}
