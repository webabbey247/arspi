"use client"

import { useState } from "react"
import { inputCls } from "@/components/admin/AdminKit"
import DialogShell from "@/components/admin/DialogShell"
import { KEPT_ON_ERASE, REMOVED_ON_ERASE } from "@/lib/personal-data"

/** Delete one person's data: shows what goes and what stays, and needs the
 *  email typed again. */
export default function EraseDialog({ email, busy, onCancel, onConfirm }: {
  email: string
  busy: boolean
  onCancel: () => void
  onConfirm: (confirmEmail: string) => void
}) {
  const [typed, setTyped] = useState("")
  const matches = typed.trim().toLowerCase() === email.toLowerCase()
  return (
    <DialogShell
      title="Delete this person's data" confirmLabel="Delete permanently" danger busy={busy}
      onCancel={onCancel} onConfirm={() => matches && onConfirm(typed.trim())}
    >
      <div>
        <p className="font-semibold mb-1">Deleted</p>
        <ul className="list-disc ml-5 text-[#69708A] space-y-0.5">{REMOVED_ON_ERASE.map(x => <li key={x}>{x}</li>)}</ul>
      </div>
      <div>
        <p className="font-semibold mb-1">Kept, because they must be retained</p>
        <ul className="list-disc ml-5 text-[#69708A] space-y-0.5">{KEPT_ON_ERASE.map(x => <li key={x}>{x}</li>)}</ul>
      </div>
      <p className="text-red-700">This can&apos;t be undone. Export the data first if the person asked for a copy.</p>
      <label className="block">
        <span className="font-semibold">Type <span className="font-mono">{email}</span> to confirm</span>
        <input value={typed} onChange={e => setTyped(e.target.value)} className={`${inputCls} mt-1`} autoComplete="off" />
      </label>
    </DialogShell>
  )
}
