import "server-only"
import { db } from "@/lib/db"

/** Whether an instructor may open an uploaded file: only one handed in on a
 *  course they teach, as an assignment submission or a project attempt.
 *  Anything else (career documents, another instructor's course, a link not
 *  attached to anything) is refused. Admins aren't checked here: they may
 *  open any file. */
export async function instructorMayOpenFile(instructorId: string, url: string): Promise<boolean> {
  // Both store files as [{ url, name, size }]; jsonb containment matches the url.
  const files = { array_contains: [{ url }] }
  const [submission, attempt] = await Promise.all([
    db.assignmentSubmission.findFirst({
      where:  { files, course: { instructorId } },
      select: { id: true },
    }),
    db.assessmentAttempt.findFirst({
      where:  { files, assessment: { course: { instructorId } } },
      select: { id: true },
    }),
  ])
  return !!(submission || attempt)
}
