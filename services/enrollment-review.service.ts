import "server-only"
import { db } from "@/lib/db"
import { accessEndDate } from "@/lib/enrollment-access"
import { personName } from "@/lib/person"
import type { EnrollmentStatus } from "@/lib/enrollment-status"
import type { DeclineInput } from "@/lib/enrollment-decisions"
import { getEnrollmentRules } from "@/services/enrollment-rules.service"
import { queueRefund, refundablePayment, sendRefund } from "@/services/refund.service"
import { sendEnrollmentConfirmation, sendEnrollmentDeclined } from "@/services/enrollment-email.service"

/** Item 20: an administrator approves or declines an enrollment waiting for
 *  review. Each decision records who made it and when. */

export type ReviewResult<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: string }
const fail = (status: number, error: string) => ({ ok: false as const, status, error })

async function pendingEnrollment(id: string) {
  const e = await db.enrollment.findUnique({ where: { id } })
  if (!e) return fail(404, "Enrollment not found.")
  if (e.status !== "PENDING_REVIEW") return fail(409, "This enrollment has already been decided.")
  return { ok: true as const, e }
}

/** Opens the course. The 12-month access starts from approval. */
export async function approveEnrollment(id: string, adminId: string): Promise<ReviewResult> {
  const found = await pendingEnrollment(id)
  if (!found.ok) return found
  const now = new Date()
  await db.enrollment.update({
    where: { id },
    data:  { status: "ACTIVE", decidedAt: now, decidedById: adminId, accessEndsAt: accessEndDate(now) },
  })
  void sendEnrollmentConfirmation(id)
  return { ok: true }
}

/** Keeps the course closed, refunds the payment in full at once, and emails
 *  the learner the reason, the refund and how to appeal. */
export async function declineEnrollment(id: string, adminId: string, d: DeclineInput): Promise<ReviewResult<{ refund: number; refundError: string | null }>> {
  const found = await pendingEnrollment(id)
  if (!found.ok) return found
  const { e } = found
  const now = new Date()
  await db.enrollment.update({
    where: { id },
    data:  { status: "DECLINED", decidedAt: now, decidedById: adminId, declineReason: d.reason, declineNote: d.note || null },
  })

  let refund = 0, refundError: string | null = null
  const owed = await refundablePayment(e.userId, e.courseId)
  if (owed && owed.remaining > 0) {
    const rules = await getEnrollmentRules()
    const row = await queueRefund({
      paymentId: owed.payment.id, enrollmentId: id, userId: e.userId, courseId: e.courseId,
      amount: owed.remaining, reason: "declined", requestedAt: now, dueDays: rules.refundDueDays,
    })
    const sent = await sendRefund(row.id, adminId)
    refund = owed.remaining
    if (!sent.ok) refundError = sent.error
  }
  void sendEnrollmentDeclined(id, { reason: d.reason, note: d.note || null, refund })
  return { ok: true, refund, refundError }
}

export type AdminEnrollmentRow = {
  id: string; status: EnrollmentStatus; enrolledAt: string
  decidedAt: string | null; decidedBy: string | null; declineReason: string | null; declineNote: string | null
  cancelledAt: string | null; cancelRequestedAt: string | null; cancelSource: string | null
  inactivityNoticeAt: string | null; inactivityReply: string | null
  paid: number
  evidence: string | null
  learner: { id: string; email: string; name: string }
  program: { id: string; title: string; slug: string; manualReview: boolean }
}

/** Enrollments for the administrators' list, newest first; `status` narrows it. */
export async function listEnrollmentsForAdmin(status?: EnrollmentStatus): Promise<AdminEnrollmentRow[]> {
  const rows = await db.enrollment.findMany({
    where:   status ? { status } : undefined,
    orderBy: { enrolledAt: "desc" },
    take:    500,
    include: {
      user:   { select: { id: true, email: true, profile: { select: { firstName: true, lastName: true } } } },
      course: { select: { id: true, title: true, slug: true, manualReview: true } },
    },
  })
  const deciders = [...new Set(rows.flatMap(r => [r.decidedById, r.cancelledById]).filter((x): x is string => !!x))]
  const pairs = rows.map(r => ({ userId: r.userId, courseId: r.courseId }))
  const [admins, payments, evidence] = await Promise.all([
    db.user.findMany({ where: { id: { in: deciders } }, select: { id: true, email: true, profile: { select: { firstName: true, lastName: true } } } }),
    db.payment.findMany({ where: { OR: pairs, status: { in: ["SUCCEEDED", "REFUNDED"] } }, select: { userId: true, courseId: true, amount: true } }),
    db.consent.findMany({ where: { OR: pairs, kind: "entry_requirements" }, orderBy: { createdAt: "desc" }, select: { userId: true, courseId: true, evidence: true } }),
  ])
  const key = (u: string, c: string | null) => `${u}|${c}`
  const adminBy = new Map(admins.map(a => [a.id, personName(a)]))
  const paidBy = new Map(payments.map(p => [key(p.userId, p.courseId), p.amount]))
  const evidenceBy = new Map<string, string | null>()
  for (const c of evidence) if (!evidenceBy.has(key(c.userId, c.courseId))) evidenceBy.set(key(c.userId, c.courseId), c.evidence)

  return rows.map(r => ({
    id: r.id, status: r.status, enrolledAt: r.enrolledAt.toISOString(),
    decidedAt: r.decidedAt?.toISOString() ?? null,
    decidedBy: r.decidedById ? adminBy.get(r.decidedById) ?? null : null,
    declineReason: r.declineReason, declineNote: r.declineNote,
    cancelledAt: r.cancelledAt?.toISOString() ?? null, cancelRequestedAt: r.cancelRequestedAt?.toISOString() ?? null,
    cancelSource: r.cancelSource,
    inactivityNoticeAt: r.inactivityNoticeAt?.toISOString() ?? null, inactivityReply: r.inactivityReply,
    paid: paidBy.get(key(r.userId, r.courseId)) ?? 0,
    evidence: evidenceBy.get(key(r.userId, r.courseId)) ?? null,
    learner: { id: r.user.id, email: r.user.email, name: personName(r.user) },
    program: r.course,
  }))
}
