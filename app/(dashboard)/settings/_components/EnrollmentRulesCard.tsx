"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { InlineSkeleton } from "@/components/ui/skeleton"
import { Toggle } from "@/components/admin/AdminKit"
import type { EnrollmentRulesInput } from "@/lib/validators/enrollment-rules"
import { OpsCard, inputCls, labelCls, primaryBtnCls } from "./settings-ui"

const ENDPOINT = "/api/admin/enrollment-rules"
type NumberRule = Exclude<keyof EnrollmentRulesInput, "blockEuUkPaid">

const FIELDS: { name: NumberRule; label: string; unit: string }[] = [
  { name: "fullRefundBusinessDays", label: "Full refund within",                unit: "business days" },
  { name: "lowProgressDays",        label: "Then a full refund within",         unit: "days of enrolling" },
  { name: "lowProgressMaxPercent",  label: "…if lessons completed are at most", unit: "percent" },
  { name: "refundDueDays",          label: "Send each refund within",           unit: "days" },
  { name: "withdrawalDays",         label: "Withdrawal button shows for",       unit: "days (EU and UK buyers)" },
  { name: "inactivityMonths",       label: "Inactivity email after",            unit: "months without a submission" },
]

/** Admins only: the refund, withdrawal and inactivity rules, editable because
 *  the final refund policy may change them. */
export function EnrollmentRulesCard() {
  const [rules, setRules]   = useState<EnrollmentRulesInput | null>(null)
  const [error, setError]   = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch(ENDPOINT)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(d => setRules(d.rules))
      .catch(() => setError("Could not load the enrollment rules."))
  }, [])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!rules) return
    setSaving(true)
    try {
      const res  = await fetch(ENDPOINT, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(rules) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(data.error ?? "Could not save the rules."); return }
      setRules(data.rules)
      toast.success("Enrollment rules saved. New cancellations use them now.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <OpsCard title="Refund and enrollment rules" note="Used to work out refunds when a learner cancels. After these windows, the refund is the unfinished share of the program, by lessons or by hours, whichever is higher.">
      {error ? <p className="text-[13px] text-amber-700">{error}</p> : !rules ? <InlineSkeleton rows={4} /> : (
        <form onSubmit={save} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            {FIELDS.map(f => (
              <div key={f.name}>
                <label htmlFor={`rule-${f.name}`} className={labelCls}>{f.label}</label>
                <div className="flex items-center gap-2">
                  <input
                    id={`rule-${f.name}`} type="number" min={0} className={`${inputCls} w-24`}
                    value={rules[f.name]}
                    onChange={e => setRules(r => r && { ...r, [f.name]: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                  />
                  <span className="text-[12.5px] text-[#69708A]">{f.unit}</span>
                </div>
              </div>
            ))}
          </div>
          <Toggle
            label="Refuse paid enrollments from the EU and the UK"
            checked={rules.blockEuUkPaid} onChange={v => setRules(r => r && { ...r, blockEuUkPaid: v })}
          />
          <p className="text-[12px] text-[#8A90A6] -mt-2">
            Turn this off only once the withdrawal terms are approved. EU and UK buyers then see a 14-day withdrawal button on their course.
          </p>
          <div className="flex justify-end">
            <button type="submit" disabled={saving} className={primaryBtnCls}>{saving ? "Saving…" : "Save rules"}</button>
          </div>
        </form>
      )}
    </OpsCard>
  )
}
