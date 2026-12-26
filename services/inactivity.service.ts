import "server-only"
import { db } from "@/lib/db"
import { getEnrollmentRules } from "@/services/enrollment-rules.service"
import { sendInactivityCheckIn } from "@/services/enrollment-email.service"
import { notifyAdmins } from "@/services/notification.service"

/** Item 23: a learner with no assignment submitted for N calendar months is
 *  asked whether they want to continue; an administrator is alerted and the
 *  reply is recorded. Asked again after another N quiet months. */

export const INACTIVITY_REPLIES = ["continue", "stop"] as const
export type InactivityReply = (typeof INACTIVITY_REPLIES)[number]

function monthsBefore(d: Date, months: number): Date {
  const out = new Date(d)
  out.setUTCMonth(out.getUTCMonth() - months)
  return out
}

export async function sendInactivityNotices(now = new Date()): Promise<number> {
  const { inactivityMonths } = await getEnrollmentRules()
  const cutoff = monthsBefore(now, inactivityMonths)
  // Quiet since before the cutoff: enrolled, last asked, and last submission.
  const candidates = await db.enrollment.findMany({
    where: {
      status: "ACTIVE", enrolledAt: { lte: cutoff }, accessEndsAt: { gt: now },
      OR: [{ inactivityNoticeAt: null }, { inactivityNoticeAt: { lte: cutoff } }],
    },
    select: {
      id: true, userId: true, courseId: true,
      user:   { select: { email: true } },
      course: { select: { title: true, slug: true } },
    },
    take: 200,
  })
  if (candidates.length === 0) return 0
  const recent = await db.assignmentSubmission.groupBy({
    by: ["userId", "courseId"],
    where: { OR: candidates.map(c => ({ userId: c.userId, courseId: c.courseId })), submittedAt: { gt: cutoff } },
  })
  const active = new Set(recent.map(r => `${r.userId}|${r.courseId}`))
  const quiet = candidates.filter(c => !active.has(`${c.userId}|${c.courseId}`))

  for (const e of quiet) {
    const claimed = await db.enrollment.updateMany({
      where: { id: e.id, OR: [{ inactivityNoticeAt: null }, { inactivityNoticeAt: { lte: cutoff } }] },
      data:  { inactivityNoticeAt: now, inactivityReply: null, inactivityRepliedAt: null },
    })
    if (claimed.count === 0) continue
    await sendInactivityCheckIn({ email: e.user.email, title: e.course.title, slug: e.course.slug, months: inactivityMonths })
  }
  if (quiet.length > 0) {
    await notifyAdmins({
      type:  "inactive_learner",
      title: `${quiet.length} inactive ${quiet.length === 1 ? "learner" : "learners"} emailed`,
      body:  `No assignment submitted for ${inactivityMonths} months: ${quiet.map(q => `${q.user.email} (${q.course.title})`).slice(0, 10).join(", ")}${quiet.length > 10 ? "…" : ""}`,
      link:  "/administrator/enrollments",
    }).catch(err => console.error("[inactivity] admin alert", err))
  }
  return quiet.length
}

/** The learner's answer from the check-in email. Only an open check-in can
 *  be answered, and the first answer is kept. */
export async function recordInactivityReply(userId: string, slug: string, reply: InactivityReply) {
  const e = await db.enrollment.findFirst({
    where:  { userId, course: { slug } },
    select: { id: true, inactivityNoticeAt: true, inactivityReply: true, course: { select: { title: true } } },
  })
  if (!e || !e.inactivityNoticeAt) return { ok: false as const, error: "There's no check-in waiting for an answer." }
  if (!e.inactivityReply) {
    await db.enrollment.update({ where: { id: e.id }, data: { inactivityReply: reply, inactivityRepliedAt: new Date() } })
    await notifyAdmins({
      type:  "inactive_learner",
      title: `Inactive learner replied: ${reply === "continue" ? "wants to continue" : "wants to stop"}`,
      body:  e.course.title,
      link:  "/administrator/enrollments",
    }).catch(err => console.error("[inactivity] reply alert", err))
  }
  return { ok: true as const, reply: (e.inactivityReply as InactivityReply | null) ?? reply, title: e.course.title }
}
