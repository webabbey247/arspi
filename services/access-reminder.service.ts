import "server-only"
import { db } from "@/lib/db"
import { sendAccessEndingReminder } from "@/services/enrollment-email.service"

/** How long before access ends the learner is reminded. */
export const REMINDER_DAYS_BEFORE = 14

/** Emails each learner whose access ends within the reminder window and who
 *  hasn't been reminded yet, then marks them so a rerun sends nothing twice. */
export async function sendDueAccessReminders(now = new Date()): Promise<number> {
  const windowEnd = new Date(now.getTime() + REMINDER_DAYS_BEFORE * 24 * 60 * 60 * 1000)
  const due = await db.enrollment.findMany({
    where: {
      status: "ACTIVE", accessReminderSentAt: null,
      accessEndsAt: { gt: now, lte: windowEnd },
    },
    select: {
      id: true, accessEndsAt: true,
      user:   { select: { email: true } },
      course: { select: { title: true, slug: true } },
    },
    take: 200,
  })
  for (const e of due) {
    // Claim first: a second run at the same moment skips what this one took.
    const claimed = await db.enrollment.updateMany({
      where: { id: e.id, accessReminderSentAt: null }, data: { accessReminderSentAt: now },
    })
    if (claimed.count === 0) continue
    await sendAccessEndingReminder({ email: e.user.email, title: e.course.title, slug: e.course.slug, accessEndsAt: e.accessEndsAt })
  }
  return due.length
}
