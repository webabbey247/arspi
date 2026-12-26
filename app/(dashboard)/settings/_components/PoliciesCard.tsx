import { useEffect, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import RichTextEditor from "@/components/ui/RichTextEditor"
import { InlineSkeleton } from "@/components/ui/skeleton"
import { policyHref, type PolicySlug } from "@/lib/policies"
import { OpsCard, labelCls, primaryBtnCls } from "./settings-ui"

type Policy = { slug: PolicySlug; title: string; body: string; version: number; updatedAt: string | null }

const ENDPOINT = "/api/admin/policies"

/** Admins only: the text of the Terms, Privacy, Refund and Cookie policy
 *  pages. Saving changed text raises the version, which new consents record. */
export function PoliciesCard() {
  const [policies, setPolicies] = useState<Policy[] | null>(null)
  const [active, setActive]     = useState<PolicySlug>("terms")
  const [draft, setDraft]       = useState("")
  const [error, setError]       = useState("")
  const [saving, setSaving]     = useState(false)

  useEffect(() => {
    fetch(ENDPOINT)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(d => { setPolicies(d.policies); setDraft(d.policies[0]?.body ?? "") })
      .catch(() => setError("Could not load the policies."))
  }, [])

  const current = policies?.find(p => p.slug === active)

  function pick(slug: PolicySlug) {
    setActive(slug)
    setDraft(policies?.find(p => p.slug === slug)?.body ?? "")
  }

  async function save() {
    setSaving(true)
    try {
      const res  = await fetch(ENDPOINT, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug: active, body: draft }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(data.error ?? "Could not save the policy."); return }
      setPolicies(ps => ps?.map(p => (p.slug === active ? data.policy : p)) ?? ps)
      toast.success(`${data.policy.title} saved (version ${data.policy.version}).`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <OpsCard title="Policies" note="The Terms, Privacy, Refund and Cookie pages. Learners agree to the version in force when they sign up.">
      {error ? (
        <p className="text-[13px] text-amber-700">{error}</p>
      ) : !policies || !current ? (
        <InlineSkeleton rows={3} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Policy">
            {policies.map(p => (
              <button
                key={p.slug} type="button" role="tab" aria-selected={p.slug === active} onClick={() => pick(p.slug)}
                className={`px-3 py-1.5 rounded-full text-[12.5px] font-bold border transition-colors ${p.slug === active ? "bg-[#6655DF] border-[#6655DF] text-white" : "bg-white border-[#DFE2ED] text-[#171C35] hover:border-[#6655DF]"}`}
              >
                {p.title}{p.body ? "" : " (empty)"}
              </button>
            ))}
          </div>
          <div>
            <p className={labelCls}>
              {current.title} · {current.version > 0 ? `version ${current.version}` : "not published yet"} ·{" "}
              <Link href={policyHref(active)} target="_blank" className="text-[#6655DF]">View page</Link>
            </p>
            <RichTextEditor key={active} value={draft} onChange={setDraft} placeholder="Paste or write the policy text…" minHeight={260} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[12px] text-[#8A90A6]">Changing the text raises the version.</p>
            <button type="button" onClick={save} disabled={saving} className={primaryBtnCls}>{saving ? "Saving…" : "Save policy"}</button>
          </div>
        </div>
      )}
    </OpsCard>
  )
}
