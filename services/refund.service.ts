import "server-only"
import type { Prisma } from "@prisma/client"
import { db } from "@/lib/db"
import { stripe } from "@/lib/stripe"
import type { RefundQuote } from "@/lib/refund-policy"
import { personName } from "@/lib/person"

/** Refunds owed and sent. Every refund is a row here first, so the list an
 *  administrator works from is complete; send() is the only place that
 *  talks to Stripe. */

export type RefundReason = "declined" | "cancelled" | "withdrawal" | "blocked_country"

const DAY_MS = 86_400_000

/** What was paid for this enrollment, less what's already been refunded. */
export async function refundablePayment(userId: string, courseId: string) {
  const payment = await db.payment.findFirst({
    where:   { userId, courseId, status: "SUCCEEDED" },
    orderBy: { createdAt: "desc" },
  })
  if (!payment) return null
  const refunded = await db.refund.aggregate({ where: { paymentId: payment.id }, _sum: { amount: true } })
  return { payment, remaining: Math.max(0, payment.amount - (refunded._sum.amount ?? 0)) }
}

/** Puts a refund on the administrators' list, due `dueDays` after the request. */
export async function queueRefund(r: {
  paymentId: string; enrollmentId: string | null; userId: string; courseId: string
  amount: number; reason: RefundReason; requestedAt: Date; dueDays: number; quote?: RefundQuote
}) {
  return db.refund.create({
    data: {
      paymentId: r.paymentId, enrollmentId: r.enrollmentId, userId: r.userId, courseId: r.courseId,
      amount: r.amount, reason: r.reason, requestedAt: r.requestedAt,
      dueAt: new Date(r.requestedAt.getTime() + r.dueDays * DAY_MS),
      calculation: (r.quote ?? null) as Prisma.InputJsonValue,
    },
  })
}

/** The Checkout session's payment intent; Payment.stripePaymentId holds the session id. */
async function paymentIntentOf(stripePaymentId: string | null): Promise<string | null> {
  if (!stripePaymentId) return null
  if (stripePaymentId.startsWith("pi_")) return stripePaymentId
  const session = await stripe.checkout.sessions.retrieve(stripePaymentId)
  const pi = session.payment_intent
  return typeof pi === "string" ? pi : pi?.id ?? null
}

export type SendResult = { ok: true } | { ok: false; error: string }

/** Sends a pending refund to the original card through Stripe. Safe to retry:
 *  Stripe's idempotency key stops a second refund for the same row. */
export async function sendRefund(refundId: string, adminId: string | null): Promise<SendResult> {
  const refund = await db.refund.findUnique({ where: { id: refundId } })
  if (!refund) return { ok: false, error: "Refund not found." }
  if (refund.status === "PROCESSED") return { ok: true }

  const payment = await db.payment.findUnique({ where: { id: refund.paymentId } })
  try {
    const intent = await paymentIntentOf(payment?.stripePaymentId ?? null)
    if (!intent) throw new Error("This payment has no Stripe record to refund.")
    const sent = await stripe.refunds.create(
      { payment_intent: intent, amount: Math.round(refund.amount * 100) },
      { idempotencyKey: `refund-${refund.id}` },
    )
    await db.refund.update({
      where: { id: refund.id },
      data:  { status: "PROCESSED", processedAt: new Date(), processedById: adminId, stripeRefundId: sent.id, error: null },
    })
    // A payment refunded in full is marked so.
    if (payment) {
      const total = await db.refund.aggregate({ where: { paymentId: payment.id, status: "PROCESSED" }, _sum: { amount: true } })
      if ((total._sum.amount ?? 0) >= payment.amount - 0.005) {
        await db.payment.update({ where: { id: payment.id }, data: { status: "REFUNDED" } })
      }
    }
    return { ok: true }
  } catch (err) {
    const error = err instanceof Error ? err.message : "Stripe refused the refund."
    console.error("[refund] send failed", refund.id, err)
    await db.refund.update({ where: { id: refund.id }, data: { error } })
    return { ok: false, error }
  }
}

export type RefundRow = {
  id: string; amount: number; reason: RefundReason; status: "PENDING" | "PROCESSED"
  requestedAt: string; dueAt: string; processedAt: string | null; error: string | null
  calculation: RefundQuote | null
  learner: { id: string; email: string; name: string }
  program: { title: string; slug: string } | null
}

/** Every refund, pending first (soonest due first), then the sent ones. */
export async function listRefunds(): Promise<RefundRow[]> {
  const rows = await db.refund.findMany({ orderBy: [{ status: "asc" }, { dueAt: "asc" }], take: 500 })
  const [users, courses] = await Promise.all([
    db.user.findMany({
      where:  { id: { in: [...new Set(rows.map(r => r.userId))] } },
      select: { id: true, email: true, profile: { select: { firstName: true, lastName: true } } },
    }),
    db.course.findMany({ where: { id: { in: [...new Set(rows.map(r => r.courseId))] } }, select: { id: true, title: true, slug: true } }),
  ])
  const userBy = new Map(users.map(u => [u.id, u]))
  const courseBy = new Map(courses.map(c => [c.id, c]))
  return rows.map(r => {
    const u = userBy.get(r.userId)
    return {
      id: r.id, amount: r.amount, reason: r.reason as RefundReason, status: r.status,
      requestedAt: r.requestedAt.toISOString(), dueAt: r.dueAt.toISOString(),
      processedAt: r.processedAt?.toISOString() ?? null, error: r.error,
      calculation: (r.calculation as RefundQuote | null) ?? null,
      learner: { id: r.userId, email: u?.email ?? "", name: u ? personName(u) : "Unknown" },
      program: courseBy.get(r.courseId) ?? null,
    }
  })
}
