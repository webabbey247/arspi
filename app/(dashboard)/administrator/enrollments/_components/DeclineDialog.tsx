"use client"

import { useState } from "react"
import { inputCls } from "@/components/admin/AdminKit"
import { fmtUsd } from "@/lib/format"
import { DECLINE_NOTE_REQUIRED, DECLINE_REASONS } from "@/lib/enrollment-decisions"
import DialogShell from "@/components/admin/DialogShell"
import type { EnrollmentRow } from "./types"

/** Decline with a required reason; the learner is emailed it and refunded in full. */
export default function DeclineDialog({ row, busy, onCancel, onConfirm }: {
  row: EnrollmentRow
  busy: boolean
  onCancel: () => void
  onConfirm: (d: { reason: string; note: string }) => void
}) {
  const [reason, setReason] = useState<string>("")
  const [note, setNote]     = useState("")
  const [error, setError]   = useState<string | null>(null)

  const submit = () => {
    if (!reason) return setError("Choose a reason.")
    if (reason === "Other" && !note.trim()) return setError(DECLINE_NOTE_REQUIRED)
    onConfirm({ reason, note: note.trim() })
  }

  return (
    <DialogShell title="Decline enrollment" confirmLabel="Decline and refund" danger busy={busy} onCancel={onCancel} onConfirm={submit}>
      <p>
        <span className="font-semibold">{row.learner.name}</span> in <span className="font-semibold">{row.program.title}</span>.
        {" "}{row.paid > 0 ? `${fmtUsd(row.paid)} will be refunded in full to their card.` : "No payment was taken."}
      </p>
      <label className="block">
        <span className="font-semibold">Reason</span>
        <select value={reason} onChange={e => { setReason(e.target.value); setError(null) }} className={`${inputCls} mt-1`}>
          <option value="">Choose a reason</option>
          {DECLINE_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="font-semibold">Note to the learner</span> <span className="text-[#8A90A6]">{reason === "Other" ? "(required)" : "(optional)"}</span>
        <textarea value={note} onChange={e => { setNote(e.target.value); setError(null) }} rows={3} maxLength={1000} className={`${inputCls} mt-1`} />
      </label>
      <p className="text-[12px] text-[#69708A]">They&apos;re emailed the reason, the refund amount and how to appeal.</p>
      {error && <p className="text-[12.5px] text-red-600">{error}</p>}
    </DialogShell>
  )
}
