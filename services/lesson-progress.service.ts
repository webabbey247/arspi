import { db } from "@/lib/db"
import { issueCertificate } from "@/services/certificate.service"
import { hasPassedCourse } from "@/services/assessment.service"

// ── Curriculum shape (mirrors the JSON stored on Course.curriculum) ────────────

export type CurriculumVariant = { question?: string; options?: string[]; correctIndex?: number }
export type CurriculumBlock  = { id?: string; type?: string; correctIndex?: number; explanation?: string; submissionType?: string; variants?: CurriculumVariant[] }
export type CurriculumLesson = { id?: string; title: string; description?: string | null; blocks?: CurriculumBlock[] | null }
export type CurriculumChapter = { id?: string; title: string; lessons?: CurriculumLesson[] | null }

/** Flattens every lesson id present in a course's curriculum JSON. Chapters/lessons
 *  created before the id-stamping change may not have one yet — those are simply
 *  excluded (they can't be marked complete until the program is re-saved). */
export function collectLessonIds(curriculum: unknown): string[] {
  if (!Array.isArray(curriculum)) return []
  const ids: string[] = []
  for (const chapter of curriculum as CurriculumChapter[]) {
    if (!Array.isArray(chapter?.lessons)) continue
    for (const lesson of chapter.lessons) {
      if (lesson?.id) ids.push(lesson.id)
    }
  }
  return ids
}

/** Every quiz content-block id in a lesson, keyed by lesson id. Lessons with no
 *  quiz block are omitted — a lesson only "requires a quiz" if this map has it. */
export function collectQuizBlocksByLesson(curriculum: unknown): Map<string, string[]> {
  const map = new Map<string, string[]>()
  if (!Array.isArray(curriculum)) return map
  for (const chapter of curriculum as CurriculumChapter[]) {
    if (!Array.isArray(chapter?.lessons)) continue
    for (const lesson of chapter.lessons) {
      if (!lesson?.id || !Array.isArray(lesson.blocks)) continue
      const quizIds = lesson.blocks.filter(b => b?.type === "quiz" && b.id).map(b => b!.id!)
      if (quizIds.length > 0) map.set(lesson.id, quizIds)
    }
  }
  return map
}

/** Finds a quiz content-block by id anywhere in the curriculum and returns which
 *  lesson it belongs to plus its correct-answer index (server-side source of
 *  truth — never trust a client-submitted "this was correct" claim). */
/** Resolves a quiz block's answer key. `variantKeys` holds the key for each
 *  alternative phrasing, in the order the student is served them. */
export function findQuizBlock(
  curriculum: unknown,
  blockId: string,
): { lessonId: string; correctIndex: number; variantKeys: number[]; explanation: string | null } | null {
  if (!Array.isArray(curriculum)) return null
  for (const chapter of curriculum as CurriculumChapter[]) {
    if (!Array.isArray(chapter?.lessons)) continue
    for (const lesson of chapter.lessons) {
      if (!lesson?.id || !Array.isArray(lesson.blocks)) continue
      const block = lesson.blocks.find(b => b?.id === blockId && b?.type === "quiz")
      if (block) {
        const variants = Array.isArray(block.variants) ? block.variants as { correctIndex?: number }[] : []
        return {
          lessonId:     lesson.id,
          correctIndex: block.correctIndex ?? -1,
          variantKeys:  variants.map(v => v?.correctIndex ?? -1),
          explanation:  typeof block.explanation === "string" && block.explanation.trim() ? block.explanation.trim() : null,
        }
      }
    }
  }
  return null
}

/** True if a lesson has a quiz block — such a lesson can only be completed by
 *  answering that quiz correctly (setQuizAnswer), never through the plain
 *  lesson-completion PATCH. */
export function lessonRequiresQuiz(lesson: CurriculumLesson | null): boolean {
  return !!lesson?.blocks?.some(b => b?.type === "quiz" && b?.id)
}

/** A lesson is "complete": for a quiz-bearing lesson, every quiz block in it
 *  has been answered correctly; otherwise, it's in completedIds. Mirrors the
 *  client's isLessonDone() — kept here so server-side gating checks use the
 *  exact same definition instead of a second, potentially-drifting copy. */
export function isLessonComplete(lesson: CurriculumLesson, completedIds: Set<string>, passedQuizIds: Set<string>): boolean {
  if (!lesson.id) return false
  const quizIds = (lesson.blocks ?? []).filter(b => b?.type === "quiz" && b.id).map(b => b!.id!)
  if (quizIds.length > 0) return quizIds.every(id => passedQuizIds.has(id))
  return completedIds.has(lesson.id)
}

export function isChapterComplete(chapter: CurriculumChapter, completedIds: Set<string>, passedQuizIds: Set<string>): boolean {
  const lessons = chapter.lessons ?? []
  return lessons.length === 0 || lessons.every(l => isLessonComplete(l, completedIds, passedQuizIds))
}

/** Finds the lesson object with the given id anywhere in the curriculum. */
export function findLessonById(curriculum: unknown, lessonId: string): CurriculumLesson | null {
  if (!Array.isArray(curriculum)) return null
  for (const chapter of curriculum as CurriculumChapter[]) {
    const found = chapter?.lessons?.find(l => l?.id === lessonId)
    if (found) return found
  }
  return null
}

/** True if every chapter before the one containing `lessonId` is fully
 *  complete — the sequential-unlock rule enforced server-side, not just in
 *  the UI. False if the lesson isn't found in the curriculum at all. */
export function isLessonUnlocked(curriculum: unknown, lessonId: string, completedIds: Set<string>, passedQuizIds: Set<string>): boolean {
  if (!Array.isArray(curriculum)) return false
  const chapters = curriculum as CurriculumChapter[]
  for (let ci = 0; ci < chapters.length; ci++) {
    if (chapters[ci]?.lessons?.some(l => l?.id === lessonId)) {
      return chapters.slice(0, ci).every(c => isChapterComplete(c, completedIds, passedQuizIds))
    }
  }
  return false
}

/** Deep-clones curriculum with every quiz block's correctIndex removed. Used
 *  before sending curriculum to a student client (GET /api/student/programs/
 *  [slug]) — the correct answer must never cross the network to the student,
 *  regardless of chapter/lesson lock state; only server-side answer-checking
 *  (setQuizAnswer, via findQuizBlock) may see it. */
export function stripQuizAnswers(curriculum: unknown): unknown {
  if (!Array.isArray(curriculum)) return curriculum
  return (curriculum as Record<string, unknown>[]).map(chapter => {
    const lessons = (chapter as { lessons?: unknown }).lessons
    if (!Array.isArray(lessons)) return chapter
    return {
      ...chapter,
      lessons: lessons.map((lesson: Record<string, unknown>) => {
        const blocks = lesson?.blocks
        if (!Array.isArray(blocks)) return lesson
        return {
          ...lesson,
          blocks: blocks.map((block: Record<string, unknown>) =>
            block?.type === "quiz"
              ? {
                  ...block,
                  correctIndex: undefined,
                  // Often names the right option, so it is only returned by
                  // the answer check, after a wrong answer.
                  explanation: undefined,
                  // Variants carry their own key — stripping only the top-level
                  // one would ship every retake answer to the browser.
                  variants: Array.isArray(block.variants)
                    ? (block.variants as Record<string, unknown>[]).map(v => ({ ...v, correctIndex: undefined }))
                    : block.variants,
                }
              : block
          ),
        }
      }),
    }
  })
}

/** True if the lesson holds an assignment that takes a submission. Handing
 *  that work in is what completes the lesson. */
export function lessonTakesSubmission(lesson: CurriculumLesson): boolean {
  return (lesson.blocks ?? []).some(b => b?.type === "assignment" && !!b.id && (b.submissionType ?? "none") !== "none")
}

/** A module's "lessons" for due-date purposes: everything except the lessons
 *  that hold its assignment. "Submit within N days of finishing the module"
 *  can't count from completing the assignment itself. */
export function moduleLessonsDone(chapter: CurriculumChapter, completedIds: Set<string>, passedQuizIds: Set<string>): boolean {
  const teaching = (chapter.lessons ?? []).filter(l => l?.id && !lessonTakesSubmission(l))
  return teaching.length > 0 && teaching.every(l => isLessonComplete(l, completedIds, passedQuizIds))
}

export function readModulesDoneAt(value: unknown): Record<string, string> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, string> : {}
}

/** Records, once, when the learner finished each module's lessons. Called
 *  whenever a lesson is completed; a module already stamped keeps its date. */
export async function stampFinishedModules(userId: string, courseId: string) {
  const [course, row] = await Promise.all([
    db.course.findUnique({ where: { id: courseId }, select: { curriculum: true } }),
    db.lessonProgress.findUnique({ where: { userId_courseId: { userId, courseId } } }),
  ])
  if (!course || !row || !Array.isArray(course.curriculum)) return
  const completed = new Set(Array.isArray(row.completedIds) ? row.completedIds as string[] : [])
  const passed    = new Set(Array.isArray(row.passedQuizIds) ? row.passedQuizIds as string[] : [])
  const stamps    = readModulesDoneAt(row.modulesDoneAt)
  const now       = new Date().toISOString()
  let changed = false
  for (const chapter of course.curriculum as CurriculumChapter[]) {
    if (!chapter?.id || stamps[chapter.id]) continue
    if (moduleLessonsDone(chapter, completed, passed)) {
      stamps[chapter.id] = now
      changed = true
    }
  }
  if (changed) {
    await db.lessonProgress.update({ where: { id: row.id }, data: { modulesDoneAt: stamps } })
  }
}

/** Remembers the lesson the learner last opened, for "Continue where you left off". */
export async function recordLessonOpened(userId: string, courseId: string, lessonId: string) {
  const now = new Date()
  await db.lessonProgress.upsert({
    where:  { userId_courseId: { userId, courseId } },
    create: { userId, courseId, completedIds: [], lastLessonId: lessonId, lastOpenedAt: now },
    update: { lastLessonId: lessonId, lastOpenedAt: now },
  })
}

// ── Reads ────────────────────────────────────────────────────────────────────

export async function getLessonProgress(userId: string, courseId: string): Promise<string[]> {
  const row = await db.lessonProgress.findUnique({ where: { userId_courseId: { userId, courseId } } })
  return Array.isArray(row?.completedIds) ? (row.completedIds as string[]) : []
}

/** Both halves of a learner's progress row in one read. */
export async function getProgress(userId: string, courseId: string): Promise<{ completedIds: string[]; passedQuizIds: string[] }> {
  const row = await db.lessonProgress.findUnique({
    where:  { userId_courseId: { userId, courseId } },
    select: { completedIds: true, passedQuizIds: true },
  })
  return {
    completedIds:  Array.isArray(row?.completedIds) ? (row.completedIds as string[]) : [],
    passedQuizIds: Array.isArray(row?.passedQuizIds) ? (row.passedQuizIds as string[]) : [],
  }
}

export async function getQuizProgress(userId: string, courseId: string): Promise<string[]> {
  const row = await db.lessonProgress.findUnique({ where: { userId_courseId: { userId, courseId } } })
  return Array.isArray(row?.passedQuizIds) ? (row.passedQuizIds as string[]) : []
}

// ── Writes ───────────────────────────────────────────────────────────────────

export type SetLessonCompletionResult = {
  completedIds:    string[]
  courseCompleted: boolean
  certificate:     { id: string; verifyCode: string } | null
}

/** Marks a curriculum lesson complete/incomplete for a student, then checks
 *  whether every lesson in the course is now complete — if so (and the
 *  enrollment isn't already marked COMPLETED), flips the enrollment and issues
 *  a certificate. Unmarking a lesson never reverts an already-completed
 *  enrollment — that stays admin-controlled, same as the manual override path. */
export async function setLessonCompletion(
  userId:      string,
  courseId:    string,
  lessonId:    string,
  completed:   boolean,
  allLessonIds: string[],
  /** The learner's completed lesson ids, when the caller already read them —
   *  saves re-reading the same row. */
  knownCompletedIds?: string[],
): Promise<SetLessonCompletionResult> {
  const existing = knownCompletedIds ?? await getLessonProgress(userId, courseId)
  const next = completed
    ? Array.from(new Set([...existing, lessonId]))
    : existing.filter(id => id !== lessonId)

  await db.lessonProgress.upsert({
    where:  { userId_courseId: { userId, courseId } },
    create: { userId, courseId, completedIds: next },
    update: { completedIds: next },
  })

  if (completed) {
    // Best effort: a failure here must not undo the completion itself.
    await stampFinishedModules(userId, courseId).catch(e => console.error("[stampFinishedModules]", e))
  }

  const courseCompleted = allLessonIds.length > 0 && allLessonIds.every(id => next.includes(id))

  let certificate: SetLessonCompletionResult["certificate"] = null
  if (courseCompleted) {
    // On a graded course, finishing the lessons is necessary but not
    // sufficient — the student also has to have passed. hasPassedCourse()
    // returns true for ungraded courses, so existing programmes are unaffected.
    const passed = await hasPassedCourse(userId, courseId)
    if (passed) {
      const enrollment = await db.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } })
      if (enrollment && enrollment.status !== "COMPLETED") {
        await db.enrollment.update({
          where: { id: enrollment.id },
          data:  { status: "COMPLETED", completedAt: new Date() },
        })
      }
      const result = await issueCertificate(userId, courseId)
      if (result.success) certificate = { id: result.data.id, verifyCode: result.data.verifyCode }
    }
  }

  return { completedIds: next, courseCompleted, certificate }
}

export type SetQuizAnswerResult = SetLessonCompletionResult & {
  correct:       boolean
  /** The author's explanation, sent only after a wrong answer. */
  explanation?:  string | null
  passedQuizIds: string[]
}

/** Records a student's answer to a quiz content-block. The correct index is
 *  looked up from the curriculum server-side — a client can only ever claim
 *  "I picked option N", never "I was right". A wrong answer changes nothing
 *  and can be retried. A correct answer persists the pass and, once every quiz
 *  in that lesson has been passed, marks the lesson complete (cascading into
 *  the same course-completion/certificate check as a manually-ticked lesson). */
export async function setQuizAnswer(
  userId:        string,
  courseId:      string,
  curriculum:    unknown,
  blockId:       string,
  selectedIndex: number,
  /** Which alternative phrasing the student is answering. 0 (or absent) is the
   *  original question; 1..n index into the block's variants. The client says
   *  which variant it is showing, never whether the answer was right. */
  variantIndex = 0,
  /** The learner's progress row, when the caller already read it. */
  known?: { completedIds: string[]; passedQuizIds: string[] },
): Promise<SetQuizAnswerResult | null> {
  const found = findQuizBlock(curriculum, blockId)
  if (!found) return null

  // An out-of-range variant can never be correct — a client that invents one
  // gets a wrong answer rather than a pass.
  const key =
    variantIndex <= 0
      ? found.correctIndex
      : found.variantKeys[variantIndex - 1] ?? -1

  const correct = key === selectedIndex && key >= 0
  // One read of the progress row for the whole answer (it used to be read up
  // to four times).
  const progress = known ?? await getProgress(userId, courseId)
  const existingQuizIds = progress.passedQuizIds

  if (!correct) {
    return { correct: false, explanation: found.explanation, passedQuizIds: existingQuizIds, completedIds: progress.completedIds, courseCompleted: false, certificate: null }
  }

  const nextQuizIds = Array.from(new Set([...existingQuizIds, blockId]))
  await db.lessonProgress.upsert({
    where:  { userId_courseId: { userId, courseId } },
    create: { userId, courseId, completedIds: [], passedQuizIds: nextQuizIds },
    update: { passedQuizIds: nextQuizIds },
  })

  // If every quiz block in this lesson is now passed, the lesson itself is done.
  const quizzesByLesson = collectQuizBlocksByLesson(curriculum)
  const lessonQuizIds   = quizzesByLesson.get(found.lessonId) ?? []
  const lessonNowDone   = lessonQuizIds.length > 0 && lessonQuizIds.every(id => nextQuizIds.includes(id))

  if (lessonNowDone) {
    const allLessonIds = collectLessonIds(curriculum)
    const result = await setLessonCompletion(userId, courseId, found.lessonId, true, allLessonIds, progress.completedIds)
    return { correct: true, passedQuizIds: nextQuizIds, ...result }
  }

  return { correct: true, passedQuizIds: nextQuizIds, completedIds: progress.completedIds, courseCompleted: false, certificate: null }
}
