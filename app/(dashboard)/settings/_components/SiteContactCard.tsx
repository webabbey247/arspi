import { useEffect, useState } from "react"
import { toast } from "sonner"
import { InlineSkeleton } from "@/components/ui/skeleton"
import { OpsCard, inputCls, labelCls, primaryBtnCls } from "./settings-ui"

type Contact = { contactEmail: string; contactPhone: string }

const ENDPOINT = "/api/admin/site-settings"

/** Admins only: the email and phone under "Contact details" on the public
 *  Contact page. A blank field is hidden there. */
export function SiteContactCard() {
  const [values, setValues] = useState<Contact | null>(null)
  const [error, setError]   = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch(ENDPOINT)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(d => setValues({ contactEmail: d.contact.contactEmail ?? "", contactPhone: d.contact.contactPhone ?? "" }))
      .catch(() => setError("Could not load the contact details."))
  }, [])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!values) return
    setSaving(true)
    try {
      const res  = await fetch(ENDPOINT, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(data.error ?? "Could not save the contact details."); return }
      toast.success("Contact details saved. The Contact page shows them now.")
    } finally {
      setSaving(false)
    }
  }

  const field = (name: keyof Contact, label: string, type: string, placeholder: string) => (
    <div>
      <label htmlFor={`site-${name}`} className={labelCls}>{label}</label>
      <input
        id={`site-${name}`} type={type} placeholder={placeholder} className={inputCls}
        value={values?.[name] ?? ""}
        onChange={e => setValues(v => v && { ...v, [name]: e.target.value })}
      />
    </div>
  )

  return (
    <OpsCard title="Public contact details" note="Shown under Contact details on the website's Contact page.">
      {error ? (
        <p className="text-[13px] text-amber-700">{error}</p>
      ) : !values ? (
        <InlineSkeleton rows={2} />
      ) : (
        <form onSubmit={save} className="space-y-4">
          {field("contactEmail", "Email", "email", "support@iarps.com")}
          {field("contactPhone", "Phone", "tel", "+1 555 010 0000")}
          <div className="flex items-center justify-between gap-3">
            <p className="text-[12px] text-[#8A90A6]">Leave a field blank to hide it.</p>
            <button type="submit" disabled={saving} className={primaryBtnCls}>{saving ? "Saving…" : "Save details"}</button>
          </div>
        </form>
      )}
    </OpsCard>
  )
}
