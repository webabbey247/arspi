"use client"

import { useState } from "react"
import { inputCls } from "@/components/admin/AdminKit"
import DialogShell from "@/components/admin/DialogShell"
import type { EnrollmentRow } from "./types"

const today = () => new Date().toISOString().slice(0, 10)

/** Enter a cancellation the learner sent by email. The refund is worked out
 *  from the day it was received. */
export default function EmailCancelDialog({ row, busy, onCancel, onConfirm }: {
  row: EnrollmentRow
  busy: boolean
  onCancel: () => void
  onConfirm: (receivedOn: string) => void
}) {
  const [receivedOn, setReceivedOn] = useState(today())
  return (
    <DialogShell title="Record a cancellation received by email" confirmLabel="Cancel enrollment" danger busy={busy} onCancel={onCancel} onConfirm={() => onConfirm(receivedOn)}>
      <p>
        <span className="font-semibold">{row.learner.name}</span> in <span className="font-semibold">{row.program.title}</span>.
        Their access ends now, they get a confirmation email, and any refund goes to Refunds with its due date.
      </p>
      <label className="block">
        <span className="font-semibold">Date the email was received</span>
        <input
          type="date" value={receivedOn} onChange={e => setReceivedOn(e.target.value)}
          min={row.enrolledAt.slice(0, 10)} max={today()} className={`${inputCls} mt-1`}
        />
      </label>
      <p className="text-[12px] text-[#69708A]">The refund rules count from this date, not from today.</p>
    </DialogShell>
  )
}
