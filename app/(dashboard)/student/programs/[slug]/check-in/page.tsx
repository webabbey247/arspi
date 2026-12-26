import type { Metadata } from "next"
import Link from "next/link"
import { requireRole } from "@/lib/session"
import { INACTIVITY_REPLIES, recordInactivityReply, type InactivityReply } from "@/services/inactivity.service"

type Props = {
  params:       Promise<{ slug: string }>
  searchParams: Promise<{ answer?: string }>
}

export const metadata: Metadata = { title: "Check-in" }

const btn = "inline-flex h-10 items-center px-5 rounded-[10px] text-[14px] font-extrabold no-underline"

/** Where the inactivity email's links land: records "continue" or "stop".
 *  Signing in is required, so only the learner can answer for themselves. */
export default async function CheckInPage({ params, searchParams }: Props) {
  const [{ slug }, { answer }, session] = await Promise.all([params, searchParams, requireRole("USER")])
  const reply = INACTIVITY_REPLIES.includes(answer as InactivityReply) ? answer as InactivityReply : null
  const result = reply ? await recordInactivityReply(session.sub, slug, reply) : null

  return (
    <div className="max-w-xl mx-auto mt-16 rounded-[16px] border border-[#DFE2ED] bg-white p-8 text-center">
      {!result || !result.ok ? (
        <p className="text-[14px] text-[#69708A]">{result?.error ?? "That link is incomplete."}</p>
      ) : result.reply === "continue" ? <>
        <h1 className="text-[20px] font-extrabold text-[#171C35] mb-2">Great, thank you</h1>
        <p className="text-[14px] text-[#69708A] mb-6">We&apos;ve noted that you want to continue {result.title}. Pick up where you left off.</p>
        <Link href={`/student/programs/${slug}`} className={`${btn} bg-[#6655DF] text-white hover:bg-[#2C2368]`}>Back to the course</Link>
      </> : <>
        <h1 className="text-[20px] font-extrabold text-[#171C35] mb-2">Thanks for letting us know</h1>
        <p className="text-[14px] text-[#69708A] mb-6">
          We&apos;ve noted that you&apos;d like to stop {result.title}. The course team may get in touch. If you want to end your
          enrollment, you can cancel it from the course page, where you&apos;ll see any refund before you confirm.
        </p>
        <Link href={`/student/programs/${slug}`} className={`${btn} border border-[#DFE2ED] text-[#171C35] hover:border-[#6655DF]`}>Go to the course page</Link>
      </>}
    </div>
  )
}
