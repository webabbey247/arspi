"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { AdminPageHeader, AdminButton, EmptyState, FilterChips, Pill } from "@/components/admin/AdminKit"
import { STATUS_PILL, KIND_TEXT, type RevisionRowStatus, type RevisionRowKind } from "@/components/admin/edit-request-labels"
import { TableSkeletonRows } from "@/components/ui/skeleton"

type Row = {
  id: string
  kind: RevisionRowKind
  status: RevisionRowStatus
  note: string | null
  submittedAt: string | null
  decidedAt: string | null
  updatedAt: string
  course: { id: string; title: string; slug: string }
  author: { name: string } | null
}

type Tab = "SUBMITTED" | "open" | "APPROVED" | "REJECTED" | "all"
const TABS: { value: Tab; label: string }[] = [
  { value: "SUBMITTED", label: "Awaiting review" },
  { value: "open",      label: "In progress" },
  { value: "APPROVED",  label: "Approved" },
  { value: "REJECTED",  label: "Rejected" },
  { value: "all",       label: "All" },
]

const fmt = (d: string | null) => d
  ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
  : "—"

export default function EditRequestsPage() {
  const [tab, setTab] = useState<Tab>("SUBMITTED")
  const [rows, setRows] = useState<Row[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (t: Tab) => {
    setLoading(true)
    try {
      const r = await fetch(`/api/programs/revisions?status=${t}`)
      const d = await r.json().catch(() => ({}))
      if (r.ok) { setRows(d.revisions ?? []); setCounts(d.counts ?? {}) }
    } finally { setLoading(false) }
  }, [])
  useEffect(() => { void load(tab) }, [tab, load])

  const countFor = (t: Tab) =>
    t === "SUBMITTED" ? counts.SUBMITTED ?? 0
    : t === "open" ? (counts.DRAFT ?? 0) + (counts.SUBMITTED ?? 0) + (counts.CHANGES_REQUESTED ?? 0)
    : t === "all" ? Object.values(counts).reduce((a, b) => a + b, 0)
    : counts[t] ?? 0

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-350 mx-auto">
      <AdminPageHeader
        title="Edit requests"
        description="Changes instructors have proposed to live programmes. Nothing changes for learners until you approve."
        actions={<AdminButton as="link" href="/administrator/programs" variant="secondary">Back to programmes</AdminButton>}
      />

      <div className="mb-4">
        <FilterChips
          value={tab}
          onChange={setTab}
          options={TABS.map(t => ({ id: t.value, label: t.label, count: countFor(t.value) }))}
        />
      </div>

      {!loading && rows.length === 0 ? (
        <EmptyState
          title={tab === "SUBMITTED" ? "Nothing waiting for review" : "No edit requests here"}
          hint={tab === "SUBMITTED" ? "When an instructor submits an edit to a live programme, it appears here and you're notified." : undefined}
        />
      ) : (
        <div className="rounded-[16px] border border-[#DFE2ED] overflow-hidden bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="bg-[#FAFAFF] border-b border-[#DFE2ED]">
                  {["Programme", "Type", "Instructor", "Submitted", "Status", ""].map((c, i) => (
                    <th key={i} className="px-4 py-2.5 text-left text-[11px] font-bold text-[#8A90A6] tracking-[0.5px] uppercase whitespace-nowrap">{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? <TableSkeletonRows colSpan={6} /> : rows.map(r => (
                  <tr key={r.id} className="border-b border-[#F0EFFA] last:border-none hover:bg-[#FAFAFF]">
                    <td className="px-4 py-3">
                      <Link href={`/administrator/programs/edit-requests/${r.id}`} className="font-semibold text-[#171C35] hover:text-[#6655DF]">{r.course.title}</Link>
                      {r.note && <p className="text-[12px] text-[#69708A] line-clamp-1 mt-0.5 max-w-120">{r.note}</p>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#171C35]">{KIND_TEXT[r.kind]}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#69708A]">{r.author?.name ?? "—"}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#69708A]">{fmt(r.submittedAt)}</td>
                    <td className="px-4 py-3 whitespace-nowrap"><Pill tone={STATUS_PILL[r.status].tone}>{STATUS_PILL[r.status].label}</Pill></td>
                    <td className="px-4 py-3 whitespace-nowrap text-right">
                      <Link href={`/administrator/programs/edit-requests/${r.id}`} className="text-[13px] font-bold text-[#6655DF] hover:text-[#2C2368]">
                        {r.status === "SUBMITTED" ? "Review" : "View"}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
