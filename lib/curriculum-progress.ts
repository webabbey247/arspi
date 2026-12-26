/** Curriculum progress maths for the learner's course player: which lessons
 *  and sections are done, which sections are unlocked, the flat lesson order
 *  and where to land. Pure and client-safe (no server imports).
 *
 *  services/lesson-progress.service.ts reuses these rules for its server-side
 *  gating, so the player and the server can't disagree. */

/** The parts of a content block that progress depends on. */
export type ProgressBlock = { id?: string; type?: string; submissionType?: string; isFinalProject?: boolean }
export type ProgressLesson = { id?: string; blocks?: readonly ProgressBlock[] | null }
export type ProgressChapter<L extends ProgressLesson = ProgressLesson> = { lessons?: L[] | null }

/** A lesson in the flat, ordered list across every section. */
export type FlatLesson<L extends ProgressLesson> = { ci: number; lesson: L & { id: string }; locked: boolean }

export function quizBlockIds(lesson: ProgressLesson): string[] {
  return (lesson.blocks ?? []).filter(b => b.type === "quiz" && b.id).map(b => b.id!)
}

/** The lesson's assignment block that takes a submission, if it has one. */
export function submissionBlock<B extends ProgressBlock>(lesson: { blocks?: readonly B[] | null }): B | null {
  return (lesson.blocks ?? []).find(b => b?.type === "assignment" && !!b.id && (b.submissionType ?? "none") !== "none") ?? null
}

/** True if the lesson holds an assignment that takes a submission. Handing it
 *  in completes the lesson, so it gets no manual "Mark as complete". */
export function lessonTakesSubmission(lesson: ProgressLesson): boolean {
  return submissionBlock(lesson) !== null
}

/** What a curriculum item is: a lesson, an assignment, or the final project. */
export type LessonKind = "lesson" | "assignment" | "final"

export function lessonKind(lesson: ProgressLesson): LessonKind {
  const work = submissionBlock(lesson)
  return !work ? "lesson" : work.isFinalProject ? "final" : "assignment"
}

/** A lesson counts as done differently depending on whether it has a quiz:
 *  quiz-bearing lessons are done once every quiz block in them is passed
 *  (no separate manual tick); others use the plain completedIds toggle. */
export function isLessonDone(lesson: ProgressLesson, completed: Set<string>, passed: Set<string>): boolean {
  if (!lesson.id) return false
  const quizIds = quizBlockIds(lesson)
  if (quizIds.length > 0) return quizIds.every(id => passed.has(id))
  return completed.has(lesson.id)
}

export function isChapterDone(chapter: ProgressChapter, completed: Set<string>, passed: Set<string>): boolean {
  const lessons = chapter.lessons ?? []
  return lessons.length === 0 || lessons.every(l => isLessonDone(l, completed, passed))
}

/** Progress shown for an enrolment: 100 once completed, else lessons done
 *  over lessons in the course. */
export function progressPct(done: number, total: number, status: string): number {
  if (status === "COMPLETED") return 100
  return total > 0 ? Math.round((done / total) * 100) : 0
}

/** A section unlocks once every section before it is fully done (all lessons,
 *  and any quiz blocks within them, complete); the first is always open.
 *  `allOpen` (staff preview) opens every section. */
export function chapterUnlockStates(
  chapters: ProgressChapter[], completed: Set<string>, passed: Set<string>, allOpen: boolean,
): boolean[] {
  return chapters.map((_, i) => allOpen || chapters.slice(0, i).every(c => isChapterDone(c, completed, passed)))
}

/** Every lesson with an id across every section, in order, flagged with
 *  whether its section is locked. */
export function flattenLessons<L extends ProgressLesson>(
  chapters: ProgressChapter<L>[], unlocked: boolean[],
): FlatLesson<L>[] {
  return chapters.flatMap((chapter, ci) =>
    (chapter.lessons ?? [])
      .filter((lesson): lesson is L & { id: string } => !!lesson.id)
      .map(lesson => ({ ci, lesson, locked: !unlocked[ci] }))
  )
}

/** The nearest unlocked lessons before and after `index` in the flat list. */
export function adjacentLessons<L extends ProgressLesson>(flat: FlatLesson<L>[], index: number) {
  return {
    prev: flat.slice(0, index).reverse().find(f => !f.locked),
    next: flat.slice(index + 1).find(f => !f.locked),
  }
}

/** Where the player opens: the requested lesson if its section is unlocked
 *  (or `ignoreLocks`), else the first not-yet-done lesson in an unlocked
 *  section, else the very first lesson (a fully complete programme). */
export function pickStartLesson<L extends ProgressLesson>(
  chapters: ProgressChapter<L>[],
  completed: Set<string>,
  passed: Set<string>,
  { wantedLessonId, ignoreLocks }: { wantedLessonId: string | null; ignoreLocks: boolean },
): { ci: number; lesson: L } | null {
  let unlockedSoFar = true
  let picked: { ci: number; lesson: L } | null = null
  let firstAny: { ci: number; lesson: L } | null = null
  for (let ci = 0; ci < chapters.length; ci++) {
    const chapter = chapters[ci]
    for (const lesson of chapter.lessons ?? []) {
      if (!lesson.id) continue
      if (!firstAny) firstAny = { ci, lesson }
      if (unlockedSoFar && !picked && !isLessonDone(lesson, completed, passed)) {
        picked = { ci, lesson }
      }
    }
    unlockedSoFar = unlockedSoFar && isChapterDone(chapter, completed, passed)
  }

  let requested: { ci: number; lesson: L } | null = null
  if (wantedLessonId) {
    let open = true
    for (let ci = 0; ci < chapters.length && !requested; ci++) {
      const lesson = (chapters[ci].lessons ?? []).find(l => l.id === wantedLessonId)
      if (lesson && (open || ignoreLocks)) requested = { ci, lesson }
      open = open && isChapterDone(chapters[ci], completed, passed)
    }
  }

  return requested ?? picked ?? firstAny
}
