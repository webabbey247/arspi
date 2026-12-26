"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { CONSENT_WORDING } from "@/lib/consent"
import { EVIDENCE_MAX } from "@/lib/validators/enrollment"

/** The entry-requirements confirmation and the button that enrolls (free) or
 *  goes to Stripe (paid). POST /api/programs/[id]/checkout refuses it unless
 *  the box is ticked, so this only mirrors that rule up front. */
export default function EnrollForm({ programId, programSlug, paid }: { programId: string; programSlug: string; paid: boolean }) {
  const [confirmed, setConfirmed] = useState(false)
  const [evidence, setEvidence]   = useState("")
  const [loading, setLoading]     = useState(false)
  const router = useRouter()

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!confirmed) return
    setLoading(true)
    try {
      const res  = await fetch(`/api/programs/${programId}/checkout`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ confirmEntry: true, evidence: evidence.trim() || undefined }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(data.error ?? "Could not start enrollment. Please try again."); return }
      if (data.url) { window.location.href = data.url as string; return }
      if (data.enrolled) {
        toast.success("You're enrolled! Taking you to the course…")
        router.push(`/student/programs/${programSlug}`)
      }
    } catch {
      toast.error("Something went wrong. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-6">
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}
          className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-[#0B6FC4] cursor-pointer"
        />
        <span className="font-body text-[14px] leading-[1.5] text-[#1C2430]">{CONSENT_WORDING.entry_requirements}</span>
      </label>

      <label className="block mt-5">
        <span className="font-body text-[13px] font-semibold text-[#1C2430]">How do you meet them? <span className="font-normal text-[#6B7684]">(optional)</span></span>
        <textarea
          value={evidence} onChange={e => setEvidence(e.target.value)} maxLength={EVIDENCE_MAX} rows={3}
          placeholder="e.g. MSc in Public Health, 4 years running M&E for NGO programs"
          className="mt-1.5 w-full rounded-[3px] border border-[#D5DCE6] px-3 py-2 font-body text-[14px] focus:outline-none focus:border-[#0B6FC4]"
        />
      </label>

      <Button
        type="submit" disabled={!confirmed || loading}
        className="mt-5 w-full h-12 rounded-[3px] bg-[#0B6FC4] hover:bg-[#0A5CA5] text-white font-body text-[13px] font-semibold tracking-[0.14em] uppercase disabled:opacity-50"
      >
        {loading ? "Please wait…" : paid ? "Continue to payment" : "Enroll now"}
      </Button>
      {!confirmed && <p className="mt-2 font-body text-[12.5px] text-[#6B7684]">Tick the box above to continue.</p>}
    </form>
  )
}
