import { OPEN_STATUSES } from "@/lib/enrollment-status"

/** How long an enrollment gives access to a program, and the one rule every
 *  course route uses to decide whether it still does. Client-safe. */

export const ACCESS_MONTHS = 12

/** Shown on program pages and at enrollment. */
export const ACCESS_PERIOD_TEXT = `Access: ${ACCESS_MONTHS} months from the date of enrollment.`

/** Used when a program doesn't set its own; the database column has the
 *  same default, so this must match prisma/schema.prisma. */
export const DEFAULT_ENTRY_REQUIREMENTS =
  "This is an advanced program. You should have relevant education, or professional or research experience."

/** When access opened on `from` closes. */
export function accessEndDate(from: Date): Date {
  const end = new Date(from)
  end.setMonth(end.getMonth() + ACCESS_MONTHS)
  return end
}

type AccessEnrollment = { status: string; accessEndsAt: Date | string | null }

/** True while the learner may use the course: enrolled, not dropped, and
 *  inside the access period. */
export function hasCourseAccess<E extends AccessEnrollment>(e: E | null | undefined, now = new Date()): e is E {
  return !!e && OPEN_STATUSES.has(e.status) && !accessEnded(e, now)
}

export function accessEnded(e: AccessEnrollment, now = new Date()): boolean {
  return !!e.accessEndsAt && new Date(e.accessEndsAt) <= now
}

/** Why access is refused, worded for the learner; null when it isn't. */
export function courseAccessError(e: AccessEnrollment | null | undefined, now = new Date()): string | null {
  if (!e || e.status === "DROPPED") return "You are not enrolled in this program."
  if (e.status === "PENDING_REVIEW") return "Your enrollment is being reviewed. We'll email you as soon as it's approved."
  if (e.status === "DECLINED")       return "Your enrollment in this program was declined. Please check your email for the details."
  if (e.status === "CANCELLED")      return "You cancelled your enrollment in this program, so the course is closed."
  if (accessEnded(e, now)) {
    const day = new Date(e.accessEndsAt!).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" })
    return `Your access to this program ended on ${day}.`
  }
  return null
}
