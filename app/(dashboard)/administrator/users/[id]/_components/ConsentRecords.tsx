"use client"

import { useEffect, useState } from "react"
import { CONSENT_LABEL, type ConsentKind } from "@/lib/consent"

type Record = {
  id: string; kind: ConsentKind; accepted: boolean; wording: string; version: string | null
  courseTitle: string | null; evidence: string | null; createdAt: string
}

const when = (iso: string) => new Date(iso).toLocaleString("en-US", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short",
})

/** Every consent answer this person gave: what they were shown, what they
 *  answered, the policy version and when. Read-only. */
export default function ConsentRecords({ userId }: { userId: string }) {
  const [records, setRecords] = useState<Record[] | null>(null)
  const [error, setError]     = useState(false)

  useEffect(() => {
    fetch(`/api/admin/users/${userId}/consents`)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(d => setRecords(d.consents))
      .catch(() => setError(true))
  }, [userId])

  return (
    <div className="rounded-[16px] border border-[#DFE2ED] bg-white overflow-hidden">
      <div className="px-5 py-4 border-b border-[#F0EFFA]">
        <h2 className="text-[14px] font-bold text-[#171C35]">Consent records</h2>
      </div>
      {error ? (
        <p className="px-5 py-4 text-[13px] text-amber-700">Could not load the consent records.</p>
      ) : !records ? (
        <p className="px-5 py-4 text-[13px] text-[#69708A]">Loading…</p>
      ) : records.length === 0 ? (
        <p className="px-5 py-4 text-[13px] text-[#69708A]">No consent recorded. Accounts created before consent records began have none.</p>
      ) : (
        <ul className="divide-y divide-[#F0EFFA]">
          {records.map(r => (
            <li key={r.id} className="px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-[13px] font-bold text-[#171C35]">{CONSENT_LABEL[r.kind] ?? r.kind}</span>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${r.accepted ? "bg-emerald-50 text-emerald-700" : "bg-[#F5F6FB] text-[#69708A]"}`}>
                  {r.accepted ? "Agreed" : "Declined"}
                </span>
                {r.version && <span className="text-[11.5px] text-[#69708A]">{r.version}</span>}
                <span className="text-[11.5px] text-[#8A90A6] ml-auto">{when(r.createdAt)}</span>
              </div>
              {r.courseTitle && <p className="text-[12.5px] text-[#171C35] mt-1">{r.courseTitle}</p>}
              <p className="text-[12.5px] text-[#69708A] mt-1 whitespace-pre-line">{r.wording}</p>
              {r.evidence && <p className="text-[12.5px] text-[#171C35] mt-1 whitespace-pre-line"><b>Evidence:</b> {r.evidence}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
