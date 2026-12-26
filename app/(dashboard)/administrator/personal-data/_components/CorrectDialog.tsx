"use client"

import { useState } from "react"
import { inputCls } from "@/components/admin/AdminKit"
import DialogShell from "@/components/admin/DialogShell"
import type { PersonalDataCorrection, PersonalDataSummary } from "@/lib/personal-data"

/** Correct a name, phone or email on every record that holds it. Only
 *  fields that were changed are sent. */
export default function CorrectDialog({ data, busy, onCancel, onConfirm }: {
  data: PersonalDataSummary
  busy: boolean
  onCancel: () => void
  onConfirm: (c: PersonalDataCorrection) => void
}) {
  const start = { firstName: data.account?.firstName ?? "", lastName: data.account?.lastName ?? "", phone: data.account?.phone ?? "", newEmail: data.email }
  const [v, setV] = useState(start)
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV(s => ({ ...s, [k]: e.target.value }))

  const submit = () => {
    const c: PersonalDataCorrection = {}
    if (v.firstName.trim() && v.firstName !== start.firstName) c.firstName = v.firstName.trim()
    if (v.lastName.trim() && v.lastName !== start.lastName) c.lastName = v.lastName.trim()
    if (v.phone !== start.phone) c.phone = v.phone.trim()
    if (v.newEmail.trim().toLowerCase() !== start.newEmail) c.newEmail = v.newEmail.trim()
    onConfirm(c)
  }

  const field = (k: keyof typeof v, label: string, type = "text") => (
    <label className="block">
      <span className="font-semibold">{label}</span>
      <input type={type} value={v[k]} onChange={set(k)} className={`${inputCls} mt-1`} />
    </label>
  )

  return (
    <DialogShell title="Correct personal data" confirmLabel="Save corrections" busy={busy} onCancel={onCancel} onConfirm={submit}>
      <p className="text-[#69708A]">Changes apply to the account and to every enquiry, consultation, workshop and application under this email.</p>
      <div className="grid grid-cols-2 gap-3">{field("firstName", "First name")}{field("lastName", "Last name")}</div>
      {field("phone", "Phone", "tel")}
      {field("newEmail", "Email", "email")}
    </DialogShell>
  )
}
