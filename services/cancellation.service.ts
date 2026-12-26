import "server-only"
import { db } from "@/lib/db"
import { isLessonDone, type ProgressChapter } from "@/lib/curriculum-progress"
import { estimateLessonMinutes, type DurationLesson } from "@/lib/lesson-duration"
import { paidEnrollmentBlocked } from "@/lib/blocked-countries"
import { CANCELLABLE_STATUSES } from "@/lib/enrollment-status"
import { explainRefund, quoteRefund, type RefundQuote } from "@/lib/refund-policy"
import { getEnrollmentRules, type EnrollmentRules } from "@/services/enrollment-rules.service"
import { queueRefund, refundablePayment } from "@/services/refund.service"
import { sendCancellationConfirmation } from "@/services/enrollment-email.service"
import { notifyAdmins, notifySafely } from "@/services/notification.service"

/** Items 21 and 22: a learner cancels (or withdraws), or an administrator
 *  enters a cancellation received by email. Access ends at once; the refund
 *  goes on the administrators' list with its due date. */

const DAY_MS = 86_400_000
type Lesson = DurationLesson & { id?: string; blocks?: { id?: string; type?: string }[] | null }

/** Lessons and estimated minutes done, out of the whole program. */
async function progressShare(userId: string, courseId: string) {
  const [course, progress] = await Promise.all([
    db.course.findUnique({ where: { id: courseId }, select: { curriculum: true } }),
    db.lessonProgress.findFirst({ where: { userId, courseId }, select: { completedIds: true, passedQuizIds: true } }),
  ])
  const chapters = (Array.isArray(course?.curriculum) ? course.curriculum : []) as ProgressChapter<Lesson>[]
  const completed = new Set(Array.isArray(progress?.completedIds) ? progress.completedIds as string[] : [])
  const passed    = new Set(Array.isArray(progress?.passedQuizIds) ? progress.passedQuizIds as string[] : [])
  const lessons = { done: 0, total: 0 }, minutes = { done: 0, total: 0 }
  for (const lesson of chapters.flatMap(c => c.lessons ?? [])) {
    if (!lesson.id) continue
    const mins = estimateLessonMinutes(lesson)
    lessons.total++; minutes.total += mins
    if (isLessonDone(lesson, completed, passed)) { lessons.done++; minutes.done += mins }
  }
  return { lessons, minutes }
}

export type CancellationQuote = {
  enrollmentId: string
  amount:       number
  explanation:  string
  quote:        RefundQuote
  /** The 14-day withdrawal right applies (EU or UK billing address). */
  withdrawal:   { available: boolean; endsAt: string | null }
}

type Fail = { ok: false; status: number; error: string }
const fail = (status: number, error: string): Fail => ({ ok: false, status, error })

/** The withdrawal window, for a paid enrollment billed to the EU or UK. */
function withdrawalWindow(enrolledAt: Date, billingCountry: string | null, rules: EnrollmentRules, at: Date) {
  if (!paidEnrollmentBlocked(billingCountry)) return { available: false, endsAt: null }
  const endsAt = new Date(enrolledAt.getTime() + rules.withdrawalDays * DAY_MS)
  return { available: at <= endsAt, endsAt: endsAt.toISOString() }
}

async function buildQuote(
  e: { id: string; userId: string; courseId: string; enrolledAt: Date },
  requestedAt: Date, wantWithdrawal: boolean,
) {
  const [rules, owed, share] = await Promise.all([
    getEnrollmentRules(), refundablePayment(e.userId, e.courseId), progressShare(e.userId, e.courseId),
  ])
  const withdrawal = withdrawalWindow(e.enrolledAt, owed?.payment.billingCountry ?? null, rules, requestedAt)
  const quote = quoteRefund({
    paid: owed?.remaining ?? 0, purchasedAt: e.enrolledAt, requestedAt,
    lessons: share.lessons, minutes: share.minutes,
    withdrawal: wantWithdrawal && withdrawal.available, rules,
  })
  return { rules, owed, quote, withdrawal, explanation: explainRefund(quote, rules) }
}

async function cancellableEnrollment(where: { id: string } | { userId: string; courseId: string }) {
  const e = "id" in where
    ? await db.enrollment.findUnique({ where })
    : await db.enrollment.findUnique({ where: { userId_courseId: where } })
  if (!e) return fail(404, "Enrollment not found.")
  if (!CANCELLABLE_STATUSES.has(e.status)) return fail(409, "This enrollment can't be cancelled.")
  return { ok: true as const, e }
}

/** What the learner would get back if they cancelled (or withdrew) now. */
export async function getCancellationQuote(userId: string, courseId: string, withdrawal = false): Promise<({ ok: true } & CancellationQuote) | Fail> {
  const found = await cancellableEnrollment({ userId, courseId })
  if (!found.ok) return found
  const q = await buildQuote(found.e, new Date(), withdrawal)
  return { ok: true, enrollmentId: found.e.id, amount: q.quote.amount, explanation: q.explanation, quote: q.quote, withdrawal: q.withdrawal }
}

/** Ends access, records when it was asked for and by whom, queues the refund
 *  and emails the learner. `receivedAt` is set for emailed cancellations. */
export async function cancelEnrollment(c: {
  enrollment: { id: string } | { userId: string; courseId: string }
  source:     "learner" | "email" | "withdrawal"
  byUserId:   string
  receivedAt?: Date
}): Promise<({ ok: true; amount: number; dueAt: string | null }) | Fail> {
  const found = await cancellableEnrollment(c.enrollment)
  if (!found.ok) return found
  const { e } = found
  const now = new Date()
  const requestedAt = c.receivedAt ?? now
  if (requestedAt < e.enrolledAt) return fail(400, "The date received can't be before the enrollment date.")
  if (requestedAt > now) return fail(400, "The date received can't be in the future.")

  const q = await buildQuote(e, requestedAt, c.source === "withdrawal")
  if (c.source === "withdrawal" && !q.withdrawal.available) return fail(409, "The 14-day withdrawal period has ended.")

  const updated = await db.enrollment.updateMany({
    where: { id: e.id, status: e.status },
    data:  { status: "CANCELLED", cancelledAt: now, cancelRequestedAt: requestedAt, cancelSource: c.source, cancelledById: c.byUserId },
  })
  if (updated.count === 0) return fail(409, "This enrollment has just changed. Reload and try again.")

  let dueAt: Date | null = null
  if (q.owed && q.quote.amount > 0) {
    const refund = await queueRefund({
      paymentId: q.owed.payment.id, enrollmentId: e.id, userId: e.userId, courseId: e.courseId,
      amount: q.quote.amount, reason: c.source === "withdrawal" ? "withdrawal" : "cancelled",
      requestedAt, dueDays: q.rules.refundDueDays, quote: q.quote,
    })
    dueAt = refund.dueAt
  }
  void sendCancellationConfirmation(e.id, {
    requestedAt, refund: q.quote.amount, explanation: q.explanation, dueAt, withdrawal: c.source === "withdrawal",
  })
  notifySafely(() => notifyAdmins({
    type:  "enrollment_cancelled",
    title: c.source === "withdrawal" ? "Withdrawal requested" : "Enrollment cancelled",
    body:  q.quote.amount > 0 ? `A refund of USD $${q.quote.amount.toFixed(2)} is due by ${dueAt!.toISOString().slice(0, 10)}.` : "No refund is owed.",
    link:  "/administrator/refunds",
  }))
  return { ok: true, amount: q.quote.amount, dueAt: dueAt?.toISOString() ?? null }
}
