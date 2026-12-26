import { NextResponse } from "next/server"
import { sendDueAccessReminders } from "@/services/access-reminder.service"
import { sendInactivityNotices } from "@/services/inactivity.service"

/** GET /api/cron/daily: run once a day by Vercel Cron (vercel.json).
 *  Vercel sends `Authorization: Bearer $CRON_SECRET`; anything else is refused.
 *  Each job is independent, so one failing doesn't stop the other. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  }
  const run = async (name: string, job: () => Promise<number>) => {
    try { return await job() } catch (error) { console.error(`[cron/daily] ${name}`, error); return null }
  }
  return NextResponse.json({
    accessReminders:  await run("access reminders", () => sendDueAccessReminders()),
    inactivityEmails: await run("inactivity", () => sendInactivityNotices()),
  })
}
