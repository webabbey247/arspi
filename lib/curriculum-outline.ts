import { lessonKind, type LessonKind, type ProgressChapter } from "@/lib/curriculum-progress"

/** How many lessons, assignments and final projects a curriculum holds.
 *  Client-safe. */
export function countLessonKinds(chapters: readonly ProgressChapter[] | null | undefined): Record<LessonKind, number> {
  const counts: Record<LessonKind, number> = { lesson: 0, assignment: 0, final: 0 }
  for (const c of chapters ?? []) for (const l of c.lessons ?? []) counts[lessonKind(l)]++
  return counts
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** "22 lessons, 5 assignments and 1 final project"; parts with none are left
 *  out. Empty string for an empty curriculum. */
export function fmtLessonKinds({ lesson, assignment, final }: Record<LessonKind, number>): string {
  const parts = [
    lesson     && plural(lesson, "lesson", "lessons"),
    assignment && plural(assignment, "assignment", "assignments"),
    final      && plural(final, "final project", "final projects"),
  ].filter((p): p is string => !!p)
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : (parts[0] ?? "")
}
