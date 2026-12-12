import "server-only"
import type Stripe from "stripe"
import { stripe } from "@/lib/stripe"
import { db } from "@/lib/db"
import { APP_URL } from "@/lib/app-url"
import { fmtWorkshopDate, fmtWorkshopTime } from "@/lib/workshop-format"
import { getProgramById, enrollInProgram } from "@/services/program.service"
import { getWorkshopById, sendWorkshopConfirmation } from "@/services/workshop.service"
import { notifySafely } from "@/services/notification.service"
import { notifyWorkshopRegistration } from "@/services/notification-events.service"

/** Paid sign-ups: start a Stripe Checkout, then act on the webhook that says
 *  how it ended. Route handlers only parse input and map the result to HTTP. */

export type CheckoutResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string }

const fail = (status: number, error: string) => ({ ok: false as const, status, error })

/** One Stripe line item, priced in dollars. */
function lineItem(item: { name: string; description: string; image: string | null; dollars: number }) {
  return {
    price_data: {
      currency:     "usd",
      unit_amount:  Math.round(item.dollars * 100),
      product_data: {
        name:        item.name,
        description: item.description.slice(0, 200),
        ...(item.image ? { images: [item.image] } : {}),
      },
    },
    quantity: 1,
  }
}

// ── Programmes ────────────────────────────────────────────────────────────────

/** Free programme: enrol now. Paid: a PENDING payment and a Stripe Checkout
 *  URL; the webhook enrols once Stripe says it's paid. */
export async function startProgramCheckout(
  learner: { id: string; email: string },
  programId: string,
): Promise<CheckoutResult<{ enrolled: true } | { url: string | null }>> {
  const program = await getProgramById(programId)
  // Drafts and archived programmes aren't open — knowing an id isn't enough.
  if (!program || program.status !== "PUBLISHED") return fail(404, "Program not found.")

  const existing = await db.enrollment.findUnique({
    where: { userId_courseId: { userId: learner.id, courseId: programId } },
  })
  if (existing) return fail(409, "You are already enrolled in this program.")

  if (program.price === 0) {
    const result = await enrollInProgram(learner.id, programId)
    return result.success ? { ok: true, data: { enrolled: true } } : fail(409, result.error)
  }

  const pending = await db.payment.findFirst({
    where: { userId: learner.id, courseId: programId, status: "PENDING" },
  })
  if (pending) {
    return fail(409, "A pending payment already exists for this program. Complete or cancel it first.")
  }

  const payment = await db.payment.create({
    data:   { userId: learner.id, courseId: programId, amount: program.price, currency: "usd", status: "PENDING" },
    select: { id: true },
  })

  const checkout = await stripe.checkout.sessions.create({
    mode:           "payment",
    customer_email: learner.email,
    line_items:     [lineItem({ name: program.title, description: program.excerpt, image: program.thumbnail, dollars: program.price })],
    metadata:       { type: "program", paymentId: payment.id, courseId: programId, userId: learner.id },
    // `course` lets the success page link straight to the learner's course home.
    success_url: `${APP_URL}/programs/success?session_id={CHECKOUT_SESSION_ID}&course=${encodeURIComponent(program.slug)}`,
    cancel_url:  `${APP_URL}/programs`,
  })

  await db.payment.update({ where: { id: payment.id }, data: { stripePaymentId: checkout.id } })
  return { ok: true, data: { url: checkout.url } }
}

// ── Workshops ─────────────────────────────────────────────────────────────────

/** A PENDING registration for a paid workshop and a Stripe Checkout URL; the
 *  webhook confirms the seat once Stripe says it's paid. */
export async function startWorkshopCheckout(
  workshopId: string,
  attendee: { firstName: string; lastName: string; email: string; organisation?: string },
): Promise<CheckoutResult<{ url: string | null }>> {
  const workshop = await getWorkshopById(workshopId)
  if (!workshop) return fail(404, "Workshop not found.")
  if (!workshop.published) return fail(400, "This workshop is not available.")
  if (workshop.fee === 0 || workshop.type !== "PAID") {
    return fail(400, "This is a free workshop — use the standard registration form.")
  }
  if (workshop.capacity !== null && workshop.registered >= workshop.capacity) {
    return fail(400, "This workshop is fully booked.")
  }

  const existing = await db.workshopRegistration.findFirst({ where: { workshopId, email: attendee.email } })
  if (existing) return fail(409, "This email is already registered for this workshop.")

  const registration = await db.workshopRegistration.create({
    data: {
      firstName:     attendee.firstName,
      lastName:      attendee.lastName,
      email:         attendee.email,
      organisation:  attendee.organisation ?? null,
      workshopTitle: workshop.title,
      // Same display format as a free registration, so emails and lists match.
      workshopDate:  fmtWorkshopDate(workshop.date),
      workshopTime:  fmtWorkshopTime(workshop.startTime, workshop.endTime, workshop.timezone),
      fee:           workshop.fee,
      paymentMethod: "CARD",
      status:        "PENDING",
      workshopId,
    },
    select: { id: true },
  })

  const checkout = await stripe.checkout.sessions.create({
    mode:           "payment",
    customer_email: attendee.email,
    line_items:     [lineItem({ name: workshop.title, description: workshop.description, image: workshop.coverImage, dollars: workshop.fee })],
    metadata:       { registrationId: registration.id, workshopId },
    success_url:    `${APP_URL}/workshop/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url:     `${APP_URL}/workshops`,
  })

  await db.workshopRegistration.update({
    where: { id: registration.id },
    data:  { stripeCheckoutSessionId: checkout.id },
  })
  return { ok: true, data: { url: checkout.url } }
}

// ── Webhook outcomes ──────────────────────────────────────────────────────────

/** Checkout paid. Stripe re-delivers events, so each step acts only on a row
 *  still waiting for it and a repeat delivery does nothing. */
export async function confirmCheckout(session: Stripe.Checkout.Session): Promise<void> {
  const meta = session.metadata ?? {}

  if (meta.type === "program") {
    const { paymentId, courseId, userId } = meta
    if (!paymentId || !courseId || !userId) return
    const marked = await db.payment.updateMany({
      where: { id: paymentId, status: { in: ["PENDING", "FAILED"] } },
      data:  { status: "SUCCEEDED", stripePaymentId: session.id },
    })
    if (marked.count === 0) return
    // Already enrolled is fine: enrollInProgram reports it and changes nothing.
    await enrollInProgram(userId, courseId, { paid: true })
    return
  }

  const { registrationId, workshopId } = meta
  if (!registrationId) return
  const confirmed = await db.workshopRegistration.updateMany({
    where: { id: registrationId, status: "PENDING" },
    data:  { status: "CONFIRMED", stripeCheckoutSessionId: session.id },
  })
  if (confirmed.count === 0) return

  const registration = await db.workshopRegistration.findUniqueOrThrow({ where: { id: registrationId } })
  const workshop = workshopId
    ? await db.workshop.update({ where: { id: workshopId }, data: { registered: { increment: 1 } } })
    : null

  notifySafely(() => notifyWorkshopRegistration({
    workshopId: workshopId ?? null, workshopTitle: registration.workshopTitle,
    firstName: registration.firstName, lastName: registration.lastName,
    email: registration.email, paid: true,
  }))
  sendWorkshopConfirmation(registration, workshop, true)
}

/** Checkout abandoned: release what was held for it. */
export async function expireCheckout(session: Stripe.Checkout.Session): Promise<void> {
  const meta = session.metadata ?? {}
  if (meta.type === "program") {
    if (meta.paymentId) await db.payment.update({ where: { id: meta.paymentId }, data: { status: "FAILED" } })
    return
  }
  if (meta.registrationId) {
    await db.workshopRegistration.update({ where: { id: meta.registrationId }, data: { status: "CANCELLED" } })
  }
}
