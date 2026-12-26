"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { AdminButton, AdminPageHeader, FilterChips } from "@/components/admin/AdminKit"
import { TableSkeletonRows } from "@/components/ui/skeleton"
import { ConfirmDialog } from "@/components/ui/ConfirmDialog"
import { cn } from "@/lib/utils"
import { fmtDate, fmtUsd } from "@/lib/format"
import { REFUND_REASON_LABEL, REFUND_RULE_LABEL } from "@/lib/refund-labels"
import type { RefundRow } from "@/services/refund.service"

type Tab = "PENDING" | "PROCESSED"
const pct = (n: number) => `${Math.round(n * 100)}%`

/** Refunds owed, soonest due first, and the ones already sent. "Send refund"
 *  refunds the original card through Stripe. */
export default function AdminRefundsPage() {
  const [rows, setRows]       = useState<RefundRow[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab]         = useState<Tab>("PENDING")
  const [confirm, setConfirm] = useState<RefundRow | null>(null)
  const [sending, setSending] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res  = await fetch("/api/admin/refunds")
      const data = await res.json().catch(() => ({}))
      if (res.ok) setRows(data.refunds ?? [])
      else toast.error(data.error ?? "Could not load refunds.")
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => { load() }, [load])

  const send = async (r: RefundRow) => {
    setConfirm(null)
    setSending(r.id)
    try {
      const res  = await fetch(`/api/admin/refunds/${r.id}`, { method: "POST" })
      const data = await res.json().catch(() => ({}))
      if (res.ok) toast.success(`${fmtUsd(r.amount)} refunded to ${r.learner.name}.`)
      else toast.error(data.error ?? "Stripe refused the refund.")
      await load()
    } finally {
      setSending(null)
    }
  }

  const now = Date.now()
  const pending = rows.filter(r => r.status === "PENDING")
  const shown = useMemo(() => rows.filter(r => r.status === tab), [rows, tab])
  const overdue = pending.filter(r => new Date(r.dueAt).getTime() < now).length

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-350 mx-auto">
      <AdminPageHeader
        title="Refunds"
        description="Refunds owed after cancellations and withdrawals, with the date each is due. Declines and EU or UK billing refunds are sent at once and appear here as a record."
      />

      <div className="mt-6 mb-4 flex flex-wrap items-center gap-3">
        <FilterChips
          options={[{ id: "PENDING" as Tab, label: "To send", count: pending.length }, { id: "PROCESSED" as Tab, label: "Sent", count: rows.length - pending.length }]}
          value={tab} onChange={setTab}
        />
        {overdue > 0 && <span className="text-[13px] font-semibold text-red-600">{overdue} overdue</span>}
      </div>

      <div className="rounded-[16px] border border-[#DFE2ED] overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="bg-[#FAFAFF] border-b border-[#DFE2ED]">
              {["Learner", "Program", "Reason", "Amount", "How it was worked out", tab === "PENDING" ? "Due" : "Sent", ""].map(col => (
                <th key={col} className="px-4 py-2.5 text-left text-[11px] font-bold text-[#8A90A6] tracking-[0.5px] uppercase whitespace-nowrap">{col}</th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white">
            {loading ? <TableSkeletonRows colSpan={7} /> : shown.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-[#8A90A6]">{tab === "PENDING" ? "No refunds to send." : "No refunds sent yet."}</td></tr>
            ) : shown.map(r => {
              const late = r.status === "PENDING" && new Date(r.dueAt).getTime() < now
              const c = r.calculation
              return (
                <tr key={r.id} className="border-b border-[#F0EFFA] last:border-none align-top">
                  <td className="px-4 py-3 min-w-48">
                    <div className="font-semibold text-[#171C35]">{r.learner.name}</div>
                    <div className="text-[#69708A] mt-0.5">{r.learner.email}</div>
                  </td>
                  <td className="px-4 py-3 min-w-44 text-[#171C35]">{r.program?.title ?? "–"}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-[#69708A]">
                    {REFUND_REASON_LABEL[r.reason] ?? r.reason}
                    <div className="text-[11.5px]">Asked {fmtDate(r.requestedAt)}</div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap font-semibold text-[#171C35]">{fmtUsd(r.amount)}</td>
                  <td className="px-4 py-3 min-w-56 text-[#69708A]">
                    {c ? <>
                      {REFUND_RULE_LABEL[c.rule] ?? c.rule}
                      {c.rule === "pro_rata" && <div className="text-[11.5px]">Unfinished: {pct(c.unfinishedLessons)} of lessons, {pct(c.unfinishedHours)} of hours</div>}
                      <div className="text-[11.5px]">{c.lessonsDonePercent}% of lessons completed</div>
                    </> : "Full payment"}
                    {r.error && <div className="text-[11.5px] text-red-600 mt-1">Last attempt failed: {r.error}</div>}
                  </td>
                  <td className={cn("px-4 py-3 whitespace-nowrap", late ? "text-red-600 font-semibold" : "text-[#69708A]")}>
                    {r.status === "PENDING" ? <>{fmtDate(r.dueAt)}{late && <div className="text-[11.5px]">Overdue</div>}</> : fmtDate(r.processedAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {r.status === "PENDING" && (
                      <AdminButton onClick={() => setConfirm(r)} disabled={sending === r.id}>
                        {sending === r.id ? "Sending…" : "Send refund"}
                      </AdminButton>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {confirm && (
        <ConfirmDialog
          message={`Refund ${fmtUsd(confirm.amount)} to ${confirm.learner.name}'s card through Stripe? This can't be undone.`}
          confirmLabel="Send refund" onCancel={() => setConfirm(null)} onConfirm={() => send(confirm)}
        />
      )}
    </div>
  )
}
