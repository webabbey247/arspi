import "server-only"
import { db } from "@/lib/db"
import { absoluteAppUrl } from "@/lib/app-url"
import { sendNoticeEmail } from "@/lib/email"
import { fmtUsd } from "@/lib/format"
import { ACCESS_PERIOD_TEXT } from "@/lib/enrollment-access"
import { policyHref } from "@/lib/policies"
import { getContactDetails } from "@/services/site-settings.service"

/** Every email about an enrollment itself: pending, confirmed, declined,
 *  cancelled, access ending, the inactivity check-in and the EU/UK billing
 *  refund. Each logs and swallows its own failure: an email must never undo
 *  an enrollment, a decision or a payment. */

const longDate = (d: Date) => d.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
const courseUrl = (slug: string) => absoluteAppUrl(`/student/programs/${slug}`)
const refundPolicyUrl = () => absoluteAppUrl(policyHref("refund"))

async function send(what: string, run: () => Promise<void>) {
  try { await run() } catch (err) { console.error(`[enrollment-email] ${what}`, err) }
}

/** The enrollment, its learner and program, and what was paid. */
async function loadEnrollment(enrollmentId: string) {
  const e = await db.enrollment.findUnique({
    where:  { id: enrollmentId },
    select: {
      status: true, accessEndsAt: true, userId: true, courseId: true,
      user:   { select: { email: true } },
      course: { select: { title: true, slug: true, duration: true, entryRequirements: true, price: true } },
    },
  })
  if (!e) return null
  const payment = await db.payment.findFirst({
    where: { userId: e.userId, courseId: e.courseId, status: { in: ["SUCCEEDED", "REFUNDED"] } },
    orderBy: { createdAt: "desc" }, select: { amount: true },
  })
  return { ...e, paid: payment?.amount ?? 0 }
}

/** How to question a decision: reply, or write to the contact address. */
async function appealLine(): Promise<string> {
  const { contactEmail } = await getContactDetails().catch(() => ({ contactEmail: null }))
  return `If you think this is a mistake, reply to this email${contactEmail ? ` or write to ${contactEmail}` : ""} within 14 days with any details that support your enrollment, and we'll review it again.`
}

/** After enrolling (and after payment): what they bought, for how long and on
 *  what terms. For a program with manual review it says so instead. */
export async function sendEnrollmentConfirmation(enrollmentId: string) {
  await send("confirmation", async () => {
    const e = await loadEnrollment(enrollmentId)
    if (!e) return
    const pending = e.status === "PENDING_REVIEW"
    const summary = [
      `Program: ${e.course.title}`,
      `Price: ${e.paid > 0 ? fmtUsd(e.paid) : "Free"}`,
      ...(e.course.duration ? [`Length: ${e.course.duration}`] : []),
      pending ? ACCESS_PERIOD_TEXT : `${ACCESS_PERIOD_TEXT} Your access ends on ${longDate(e.accessEndsAt)}.`,
      `Entry requirements: ${e.course.entryRequirements}`,
      `Refund policy: ${refundPolicyUrl()}`,
    ]
    await sendNoticeEmail(pending ? {
      to: e.user.email,
      subject: `We've received your enrollment: ${e.course.title}`,
      heading: "Your enrollment is being reviewed",
      paragraphs: [
        "Thank you for enrolling. This program reviews each enrollment before the course opens, usually within two business days. We'll email you as soon as it's approved.",
        ...summary,
        "If we can't approve it, any payment is refunded in full.",
      ],
    } : {
      to: e.user.email,
      subject: `You're enrolled: ${e.course.title}`,
      heading: "Your enrollment is confirmed",
      paragraphs: [...summary, "Keep this email as your record of the enrollment."],
      cta: { label: "Start learning", url: courseUrl(e.course.slug) },
    })
  })
}

/** Declined by an administrator: the reason, the refund and how to appeal. */
export async function sendEnrollmentDeclined(enrollmentId: string, d: { reason: string; note: string | null; refund: number }) {
  await send("declined", async () => {
    const e = await loadEnrollment(enrollmentId)
    if (!e) return
    await sendNoticeEmail({
      to: e.user.email,
      subject: `Your enrollment in ${e.course.title}`,
      heading: "We couldn't approve your enrollment",
      paragraphs: [
        `We're sorry, but we couldn't approve your enrollment in ${e.course.title}.`,
        `Reason: ${d.reason}${d.note ? `. ${d.note}` : ""}`,
        d.refund > 0
          ? `We have refunded ${fmtUsd(d.refund)} in full to the card you paid with. Refunds usually take 5 to 10 business days to appear.`
          : "No payment was taken, so there is nothing to refund.",
        await appealLine(),
      ],
    })
  })
}

/** Cancelled (by the learner, by email, or a withdrawal): when, that access
 *  has ended, and the refund owed. */
export async function sendCancellationConfirmation(enrollmentId: string, c: {
  requestedAt: Date; refund: number; explanation: string; dueAt: Date | null; withdrawal: boolean
}) {
  await send("cancellation", async () => {
    const e = await loadEnrollment(enrollmentId)
    if (!e) return
    const what = c.withdrawal ? "withdrawal" : "cancellation"
    await sendNoticeEmail({
      to: e.user.email,
      subject: `Your ${what} of ${e.course.title}`,
      heading: c.withdrawal ? "Your withdrawal is confirmed" : "Your enrollment is cancelled",
      paragraphs: [
        `We recorded your ${what} of ${e.course.title} on ${longDate(c.requestedAt)}. Your access to the course has ended.`,
        c.refund > 0
          ? `Refund: ${fmtUsd(c.refund)}, to the card you paid with${c.dueAt ? `, by ${longDate(c.dueAt)}` : ""}. ${c.explanation}`
          : `Refund: none. ${c.explanation}`,
        `Refund policy: ${refundPolicyUrl()}`,
        "Keep this email as your record.",
      ],
    })
  })
}

/** A few weeks before access closes. */
export async function sendAccessEndingReminder(e: { email: string; title: string; slug: string; accessEndsAt: Date }) {
  await send("reminder", () => sendNoticeEmail({
    to:      e.email,
    subject: `Your access to ${e.title} ends on ${longDate(e.accessEndsAt)}`,
    heading: "Your program access ends soon",
    paragraphs: [
      `Your access to ${e.title} ends on ${longDate(e.accessEndsAt)}.`,
      "Finish any remaining lessons and assignments before then. Certificates you have earned stay valid after access ends.",
    ],
    cta: { label: "Continue the program", url: courseUrl(e.slug) },
  }))
}

/** No submission for months: do they want to continue? */
export async function sendInactivityCheckIn(e: { email: string; title: string; slug: string; months: number }) {
  const answer = (a: "continue" | "stop") => absoluteAppUrl(`/student/programs/${e.slug}/check-in?answer=${a}`)
  await send("inactivity", () => sendNoticeEmail({
    to:      e.email,
    subject: `Do you want to continue ${e.title}?`,
    heading: "We haven't seen your work in a while",
    paragraphs: [
      `You haven't submitted an assignment in ${e.title} for ${e.months} months. Would you like to continue?`,
      `To keep going, use the button below. If you'd rather stop, tell us here: ${answer("stop")}`,
      "If you need help or more time, just reply to this email.",
    ],
    cta: { label: "Yes, I want to continue", url: answer("continue") },
  }))
}

/** A paid enrollment refused after payment (billing address in the EU or UK). */
export async function sendBlockedCountryRefund(to: string, title: string, amount: number) {
  await send("blocked-country refund", () => sendNoticeEmail({
    to,
    subject: `Your payment for ${title} has been refunded`,
    heading: "We couldn't accept this enrollment",
    paragraphs: [
      "We can't accept paid enrollments from the EU or the UK yet, and your billing address is in one of those countries.",
      `We have refunded your payment of ${fmtUsd(amount)} in full to the card you used. Refunds usually take 5 to 10 business days to appear.`,
      "We're sorry for the trouble. Please contact us if you have any questions.",
    ],
  }))
}
