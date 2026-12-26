/** Enrollment statuses and what each one allows. Client-safe. */

export const ENROLLMENT_STATUSES = ["ACTIVE", "COMPLETED", "DROPPED", "PENDING_REVIEW", "DECLINED", "CANCELLED"] as const
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number]

export const ENROLLMENT_STATUS_LABEL: Record<EnrollmentStatus, string> = {
  ACTIVE:         "Approved",
  COMPLETED:      "Completed",
  DROPPED:        "Dropped",
  PENDING_REVIEW: "Pending review",
  DECLINED:       "Declined",
  CANCELLED:      "Cancelled",
}

/** Badge colors, shared by the admin and instructor lists. */
export const ENROLLMENT_STATUS_TONE: Record<EnrollmentStatus, string> = {
  ACTIVE:         "bg-blue-50 text-blue-700",
  COMPLETED:      "bg-emerald-50 text-emerald-700",
  DROPPED:        "bg-red-50 text-red-600",
  PENDING_REVIEW: "bg-amber-50 text-amber-700",
  DECLINED:       "bg-red-50 text-red-600",
  CANCELLED:      "bg-[#F5F6FB] text-[#69708A]",
}

/** The course is open. */
export const OPEN_STATUSES: ReadonlySet<string> = new Set(["ACTIVE", "COMPLETED"])

/** Finished with: never coming back without an administrator. */
export const CLOSED_STATUSES: ReadonlySet<string> = new Set(["DROPPED", "DECLINED", "CANCELLED"])

/** Statuses the learner can still cancel from. */
export const CANCELLABLE_STATUSES: ReadonlySet<string> = new Set(["ACTIVE", "PENDING_REVIEW"])
