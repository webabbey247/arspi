/** Labels and links for a learner's end-of-programme state (computed by
 *  services/finish-state.service.ts). Client-safe, so the dashboard and
 *  My Learning pages word every state the same way. */

export type FinishState = "in_progress" | "submit_work" | "awaiting_marking" | "not_passed" | "completed"

export type FinishInfo = {
  state: FinishState
  /** The lesson to open for the next action, when there is one. */
  lessonId: string | null
}

export type FinishView = {
  /** Main button. */
  label: string
  href:  string
  /** Short status line, e.g. under a progress bar. */
  note:  string
  /** Pill shown on a card, or null for an ordinary in-progress card. */
  badge: { text: string; cls: string } | null
}

/** The course home, or — with a lesson or tab — straight into the player. */
export function programHref(slug: string, opts?: { lessonId?: string | null; tab?: "assessments"; learn?: boolean }): string {
  const q = new URLSearchParams()
  if (opts?.lessonId) q.set("lesson", opts.lessonId)
  if (opts?.tab) q.set("tab", opts.tab)
  const qs = q.toString()
  const learn = opts?.learn || !!qs
  return `/student/programs/${slug}${learn ? "/learn" : ""}${qs ? `?${qs}` : ""}`
}

export function finishView(
  slug: string,
  finish: FinishInfo | null | undefined,
  lessons: { completed: number; total: number },
): FinishView {
  const f = finish ?? { state: "in_progress", lessonId: null }
  switch (f.state) {
    case "completed":
      return {
        label: "Review the course", href: programHref(slug),
        note:  "Completed",
        badge: { text: "Completed", cls: "bg-emerald-600 text-white" },
      }
    case "awaiting_marking":
      return {
        label: "View grades", href: programHref(slug, { tab: "assessments" }),
        note:  "Submitted, awaiting marking",
        badge: { text: "Awaiting marking", cls: "bg-sky-600 text-white" },
      }
    case "not_passed":
      return {
        label: f.lessonId ? "Resubmit your work" : "View feedback",
        href:  f.lessonId ? programHref(slug, { lessonId: f.lessonId }) : programHref(slug, { tab: "assessments" }),
        note:  "Not yet passed. Read the feedback and resubmit.",
        badge: { text: "Not yet passed", cls: "bg-rose-600 text-white" },
      }
    case "submit_work":
      return {
        label: "Go to your next submission", href: programHref(slug, { lessonId: f.lessonId }),
        note:  "All lessons done. Hand in your remaining work to finish.",
        badge: { text: "Work to submit", cls: "bg-amber-500 text-white" },
      }
    default: {
      const remaining = Math.max(0, lessons.total - lessons.completed)
      return {
        label: lessons.completed > 0 ? "Continue learning" : "Start learning",
        href:  programHref(slug),
        note:  remaining > 0 ? `${remaining} lesson${remaining === 1 ? "" : "s"} to go` : "All lessons done",
        badge: null,
      }
    }
  }
}
