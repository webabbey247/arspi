"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { AdminPageHeader, FilterChips, RowActions, RowIcon, SearchInput } from "@/components/admin/AdminKit"
import { TableSkeletonRows } from "@/components/ui/skeleton"
import EnrollmentStatusBadge from "@/components/programs/EnrollmentStatusBadge"
import { ENROLLMENT_STATUSES, ENROLLMENT_STATUS_LABEL, CANCELLABLE_STATUSES, type EnrollmentStatus } from "@/lib/enrollment-status"
import { fmtDate, fmtUsd } from "@/lib/format"
import DeclineDialog from "./_components/DeclineDialog"
import EmailCancelDialog from "./_components/EmailCancelDialog"
import type { EnrollmentRow } from "./_components/types"

type Tab = EnrollmentStatus | "ALL"
type Dialog = { kind: "decline" | "cancel"; row: EnrollmentRow } | null

const CANCEL_SOURCE: Record<string, string> = { learner: "by the learner", email: "by email", withdrawal: "withdrawal" }

/** What happened to an enrollment, in one line. */
function outcome(e: EnrollmentRow): string | null {
  if (e.status === "DECLINED") return `${e.declineReason ?? "Declined"}${e.declineNote ? `: ${e.declineNote}` : ""}${e.decidedBy ? ` (by ${e.decidedBy}, ${fmtDate(e.decidedAt)})` : ""}`
  if (e.status === "CANCELLED") return `Cancelled ${CANCEL_SOURCE[e.cancelSource ?? ""] ?? ""} on ${fmtDate(e.cancelRequestedAt)}`
  if (e.decidedAt && e.status === "ACTIVE") return `Approved by ${e.decidedBy ?? "an administrator"}, ${fmtDate(e.decidedAt)}`
  if (e.inactivityNoticeAt) return `Inactivity email ${fmtDate(e.inactivityNoticeAt)}: ${e.inactivityReply === "continue" ? "wants to continue" : e.inactivityReply === "stop" ? "wants to stop" : "no reply yet"}`
  return null
}

/** Approve or decline enrollments waiting for review, and enter
 *  cancellations that arrive by email. */
export default function AdminEnrollmentsPage() {
  const [rows, setRows]       = useState<EnrollmentRow[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab]         = useState<Tab>("PENDING_REVIEW")
  const [search, setSearch]   = useState("")
  const [dialog, setDialog]   = useState<Dialog>(null)
  const [busy, setBusy]       = useState(false)
  const router = useRouter()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res  = await fetch("/api/admin/enrollments")
      const data = await res.json().catch(() => ({}))
      if (res.ok) setRows(data.enrollments ?? [])
      else toast.error(data.error ?? "Could not load enrollments.")
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => { load() }, [load])

  const act = async (row: EnrollmentRow, body: Record<string, unknown>, done: string) => {
    setBusy(true)
    try {
      const res  = await fetch(`/api/admin/enrollments/${row.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(data.error ?? "That didn't work. Please try again."); return }
      if (data.refundError) toast.error(`Declined, but the refund failed: ${data.refundError}. It's waiting in Refunds.`)
      else toast.success(done)
      setDialog(null)
      await load()
    } finally {
      setBusy(false)
    }
  }

  const counts = useMemo(() => {
    const c = new Map<string, number>()
    for (const r of rows) c.set(r.status, (c.get(r.status) ?? 0) + 1)
    return c
  }, [rows])

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter(r =>
      (tab === "ALL" || r.status === tab) &&
      (!q || [r.learner.name, r.learner.email, r.program.title].some(v => v.toLowerCase().includes(q))),
    )
  }, [rows, tab, search])

  const actions = (r: EnrollmentRow) => [
    ...(r.status === "PENDING_REVIEW" ? [
      { label: "Approve", icon: RowIcon.publish, onSelect: () => act(r, { action: "approve" }, "Approved. The learner has been emailed.") },
      { label: "Decline", icon: RowIcon.ban, onSelect: () => setDialog({ kind: "decline", row: r }) },
    ] : []),
    ...(CANCELLABLE_STATUSES.has(r.status) ? [
      { label: "Record email cancellation", icon: RowIcon.mail, onSelect: () => setDialog({ kind: "cancel", row: r }) },
    ] : []),
    { label: "View learner", icon: RowIcon.user, onSelect: () => router.push(`/administrator/users/${r.learner.id}`) },
  ]

  const tabs = [
    ...ENROLLMENT_STATUSES.filter(s => s !== "DROPPED" || counts.get(s)).map(s => ({ id: s as Tab, label: ENROLLMENT_STATUS_LABEL[s], count: counts.get(s) ?? 0 })),
    { id: "ALL" as Tab, label: "All", count: rows.length },
  ]

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-350 mx-auto">
      <AdminPageHeader
        title="Enrollments"
        description="Approve or decline enrollments waiting for review, and record cancellations that arrive by email. Programs are set to automatic approval or review in the program editor."
      />

      <div className="mt-6 mb-4"><FilterChips options={tabs} value={tab} onChange={setTab} /></div>

      <div className="rounded-[16px] border border-[#DFE2ED] overflow-hidden">
        <div className="px-3 sm:px-4 py-3 bg-white border-b border-[#DFE2ED]">
          <SearchInput value={search} onChange={setSearch} placeholder="Search learner, email or program…" className="lg:w-80" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="bg-[#FAFAFF] border-b border-[#DFE2ED]">
                {["Learner", "Program", "Status", "Paid", "Enrolled", "Details", ""].map(col => (
                  <th key={col} className="px-4 py-2.5 text-left text-[11px] font-bold text-[#8A90A6] tracking-[0.5px] uppercase whitespace-nowrap">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? <TableSkeletonRows colSpan={7} /> : shown.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-[#8A90A6]">
                  {tab === "PENDING_REVIEW" ? "Nothing is waiting for review." : "No enrollments match."}
                </td></tr>
              ) : shown.map(r => (
                <tr key={r.id} className="border-b border-[#F0EFFA] last:border-none hover:bg-[#FAFAFF] align-top">
                  <td className="px-4 py-3 min-w-48">
                    <div className="font-semibold text-[#171C35]">{r.learner.name}</div>
                    <div className="text-[#69708A] mt-0.5">{r.learner.email}</div>
                  </td>
                  <td className="px-4 py-3 min-w-48">
                    <Link href={`/administrator/programs/${r.program.slug}`} className="text-[#171C35] hover:text-[#6655DF]">{r.program.title}</Link>
                    {r.program.manualReview && <div className="text-[11px] text-[#8A90A6] mt-0.5">Reviews each enrollment</div>}
                  </td>
                  <td className="px-4 py-3"><EnrollmentStatusBadge status={r.status} /></td>
                  <td className="px-4 py-3 whitespace-nowrap text-[#69708A]">{r.paid > 0 ? fmtUsd(r.paid) : "Free"}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-[#69708A]">{fmtDate(r.enrolledAt)}</td>
                  <td className="px-4 py-3 min-w-64 text-[#69708A]">
                    {outcome(r)}
                    {r.status === "PENDING_REVIEW" && r.evidence && (
                      <div className="mt-1"><span className="font-semibold text-[#171C35]">How they meet the requirements:</span> {r.evidence}</div>
                    )}
                  </td>
                  <td className="px-4 py-3"><div className="flex justify-end"><RowActions label={`Actions for ${r.learner.name}`} items={actions(r)} /></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {dialog?.kind === "decline" && (
        <DeclineDialog
          row={dialog.row} busy={busy} onCancel={() => setDialog(null)}
          onConfirm={d => act(dialog.row, { action: "decline", ...d }, "Declined. The learner has been emailed and refunded.")}
        />
      )}
      {dialog?.kind === "cancel" && (
        <EmailCancelDialog
          row={dialog.row} busy={busy} onCancel={() => setDialog(null)}
          onConfirm={receivedOn => act(dialog.row, { action: "cancel_email", receivedOn }, "Cancelled. The learner has been emailed.")}
        />
      )}
    </div>
  )
}
