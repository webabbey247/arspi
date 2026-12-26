import type { Metadata } from "next"
import Link from "next/link"
import { headers } from "next/headers"
import { notFound, redirect } from "next/navigation"
import withLayout from "@/hooks/useLayout"
import { getSession } from "@/lib/session"
import { db } from "@/lib/db"
import { fmtPrice } from "@/lib/format"
import { isStaffRole, STAFF_ENROLMENT_MESSAGE } from "@/lib/enrolment"
import { ACCESS_PERIOD_TEXT } from "@/lib/enrollment-access"
import { BLOCKED_COUNTRY_MESSAGE, visitorCountry } from "@/lib/blocked-countries"
import { CLOSED_STATUSES } from "@/lib/enrollment-status"
import { paidCountryBlocked } from "@/services/enrollment-rules.service"
import { policyHref } from "@/lib/policies"
import { getProgramBySlug } from "@/services/program.service"
import EnrollForm from "./EnrollForm"

type Props = { params: Promise<{ slug: string }> }

export const metadata: Metadata = { title: "Enroll", robots: { index: false } }

/** The enrollment summary: what the learner is buying, for how long, on what
 *  terms, and the entry-requirements confirmation, all before any payment. */
async function EnrollPage({ params }: Props) {
  const { slug } = await params
  const program = await getProgramBySlug(slug)
  if (!program || program.status !== "PUBLISHED") notFound()

  const session = await getSession()
  if (!session) redirect(`/login?callbackUrl=${encodeURIComponent(`/programs/${slug}/enroll`)}`)

  const enrolled = await db.enrollment.findUnique({
    where: { userId_courseId: { userId: session.sub, courseId: program.id } }, select: { status: true },
  })
  if (enrolled && !CLOSED_STATUSES.has(enrolled.status)) redirect(`/student/programs/${slug}`)

  const paid = program.price > 0
  const notice =
    isStaffRole(session.role) ? STAFF_ENROLMENT_MESSAGE
    : enrolled ? "Your earlier enrollment in this program was closed. Please contact us to enroll again."
    : paid && await paidCountryBlocked(visitorCountry(await headers())) ? BLOCKED_COUNTRY_MESSAGE
    : null

  const rows = [
    { label: "Program", value: program.title },
    { label: "Price",   value: fmtPrice(program.price) + (paid ? ", one-time payment" : "") },
    ...(program.duration ? [{ label: "Length", value: program.duration }] : []),
    { label: "Access",  value: ACCESS_PERIOD_TEXT.replace(/^Access: /, "") },
  ]

  return (
    <section className="w-full bg-[#F7F5F0] px-4 sm:px-6 md:px-10 pt-32 sm:pt-36 pb-16 sm:pb-20">
      <div className="max-w-2xl mx-auto bg-white rounded-[4px] shadow-[0_12px_40px_rgba(6,28,50,0.10)] p-6 sm:p-8 text-[#1C2430]">
        <Link href={`/programs/${slug}`} className="font-body text-[12.5px] text-[#0B6FC4] hover:text-[#0A3D6B]">← Back to the program</Link>
        <h1 className="mt-3 font-heading text-[clamp(1.6rem,3.5vw,2.2rem)] leading-[1.2] text-[#0A3D6B]">Review your enrollment</h1>

        <dl className="mt-6 divide-y divide-[#EAE5DC] border-y border-[#EAE5DC]">
          {rows.map(r => (
            <div key={r.label} className="flex gap-4 py-3">
              <dt className="w-24 shrink-0 font-body text-[11px] tracking-[0.14em] uppercase text-[#5A6675] pt-0.5">{r.label}</dt>
              <dd className="font-body text-[14.5px] text-[#1C2430]">{r.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 rounded-[3px] border border-[#E9D9B5] bg-[#FBF6EA] px-4 py-3.5">
          <div className="font-body text-[10.5px] tracking-[0.16em] uppercase text-[#8A6516]">Entry requirements</div>
          <p className="mt-1.5 font-body text-[14px] leading-[1.55] text-[#3E4A59]">{program.entryRequirements}</p>
        </div>

        <p className="mt-5 font-body text-[13.5px] leading-[1.6] text-[#3E4A59]">
          Please read the <Link href={policyHref("refund")} target="_blank" className="text-[#0B6FC4] underline">Refund Policy</Link> and
          the <Link href={policyHref("terms")} target="_blank" className="text-[#0B6FC4] underline">Terms and Conditions</Link> before
          you {paid ? "pay" : "enroll"}. We&apos;ll email you a copy of this summary.
        </p>

        {notice ? (
          <p role="alert" className="mt-6 rounded-[3px] bg-[#FDECEC] px-4 py-3 font-body text-[14px] text-[#8A1C1C]">{notice}</p>
        ) : (
          <EnrollForm programId={program.id} programSlug={slug} paid={paid} />
        )}
      </div>
    </section>
  )
}

export default withLayout(EnrollPage)
