"use client"

import Link from "next/link"
import { fmtDate } from "@/lib/format"
import type { HeldRecord, PersonalDataSummary } from "@/lib/personal-data"

function Group({ title, rows, empty }: { title: string; rows: HeldRecord[]; empty: string }) {
  return (
    <section className="rounded-[14px] border border-[#DFE2ED] bg-white p-4">
      <h3 className="text-[13px] font-extrabold text-[#171C35] mb-2">{title} <span className="text-[#8A90A6] font-semibold">({rows.length})</span></h3>
      {rows.length === 0 ? <p className="text-[12.5px] text-[#8A90A6]">{empty}</p> : (
        <ul className="space-y-1.5">
          {rows.map(r => (
            <li key={r.id} className="text-[12.5px] text-[#171C35]">
              <span className="font-semibold">{r.subject}</span> · {r.name} · <span className="text-[#69708A]">{fmtDate(r.date)}</span>
              {r.kept && <span className="ml-2 text-[11px] font-semibold text-emerald-700">kept on delete (paid or certified)</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** What's held about one person, grouped by where it came from. */
export default function HeldData({ data }: { data: PersonalDataSummary }) {
  const a = data.account
  return (
    <div className="grid md:grid-cols-2 gap-3">
      <section className="rounded-[14px] border border-[#DFE2ED] bg-white p-4 md:col-span-2">
        <h3 className="text-[13px] font-extrabold text-[#171C35] mb-2">Account</h3>
        {!a ? <p className="text-[12.5px] text-[#8A90A6]">No account uses this email.</p> : (
          <div className="text-[12.5px] text-[#171C35] space-y-1">
            <p>
              <Link href={`/administrator/users/${a.id}`} className="font-semibold hover:text-[#6655DF]">{a.name}</Link>
              {" "}· {a.role.toLowerCase()} · {a.status.toLowerCase()} · joined {fmtDate(a.createdAt)}
              {a.phone && <> · {a.phone}</>}
            </p>
            {a.erased && <p className="text-amber-700 font-semibold">This account&apos;s personal data has already been deleted.</p>}
            <p className="text-[#69708A]">
              {a.counts.enrollments} enrollments, {a.counts.grades} grades, {a.counts.certificates} certificates,
              {" "}{a.counts.payments} payments, {a.counts.submissions} submissions, {a.counts.consents} consent records
            </p>
          </div>
        )}
      </section>
      <Group title="Enquiries" rows={data.enquiries} empty="None." />
      <Group title="Consultation requests" rows={data.consultations} empty="None." />
      <Group title="Workshop registrations" rows={data.workshops} empty="None." />
      <Group title="Career applications" rows={data.applications} empty="None." />
      <section className="rounded-[14px] border border-[#DFE2ED] bg-white p-4">
        <h3 className="text-[13px] font-extrabold text-[#171C35] mb-2">Newsletter</h3>
        <p className="text-[12.5px] text-[#171C35]">
          {data.subscriber ? `${data.subscriber.status.toLowerCase()} since ${fmtDate(data.subscriber.date)}` : "Not subscribed."}
        </p>
      </section>
    </div>
  )
}
