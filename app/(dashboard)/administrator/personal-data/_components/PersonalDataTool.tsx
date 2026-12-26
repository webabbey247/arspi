"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { AdminButton, AdminPageHeader, SearchInput } from "@/components/admin/AdminKit"
import { InlineSkeleton } from "@/components/ui/skeleton"
import type { PersonalDataCorrection, PersonalDataSummary } from "@/lib/personal-data"
import HeldData from "./HeldData"
import CorrectDialog from "./CorrectDialog"
import EraseDialog from "./EraseDialog"

const API = "/api/admin/personal-data"

/** Find everything held about one person by email, then export, correct or
 *  delete it. Each action is logged. */
export default function PersonalDataTool({ email }: { email: string }) {
  const router = useRouter()
  const [query, setQuery]     = useState(email)
  const [data, setData]       = useState<PersonalDataSummary | null>(null)
  const [loading, setLoading] = useState(false)
  const [dialog, setDialog]   = useState<"correct" | "erase" | null>(null)
  const [busy, setBusy]       = useState(false)

  const lookup = useCallback(async (email: string) => {
    if (!email.trim()) return
    setLoading(true)
    try {
      const res  = await fetch(`${API}?email=${encodeURIComponent(email.trim())}`)
      const body = await res.json().catch(() => ({}))
      if (res.ok) setData(body.data)
      else { setData(null); toast.error(body.error ?? "Could not look that up.") }
    } finally {
      setLoading(false)
    }
  }, [])
  // Arriving from a user's page with ?email=.
  useEffect(() => { if (email) lookup(email) }, [email, lookup])

  const search = (e: React.FormEvent) => {
    e.preventDefault()
    router.replace(`/administrator/personal-data?email=${encodeURIComponent(query.trim())}`)
  }

  async function send(method: "PATCH" | "POST", url: string, payload: object) {
    setBusy(true)
    try {
      const res  = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(body.error ?? "That didn't work."); return null }
      setDialog(null)
      return body
    } finally {
      setBusy(false)
    }
  }

  const correct = async (c: PersonalDataCorrection) => {
    if (!data) return
    if (Object.keys(c).length === 0) { setDialog(null); return }
    const r = await send("PATCH", API, { email: data.email, ...c })
    if (r) { toast.success("Corrected on every record."); setQuery(r.email); router.replace(`/administrator/personal-data?email=${encodeURIComponent(r.email)}`) }
  }

  const erase = async (confirmEmail: string) => {
    if (!data) return
    const r = await send("POST", `${API}/erase`, { email: data.email, confirmEmail })
    if (r) { toast.success("Personal data deleted. Retained records were anonymized."); await lookup(data.email) }
  }

  const holdsAnything = !!data && (!!data.account || data.enquiries.length + data.consultations.length + data.workshops.length + data.applications.length > 0 || !!data.subscriber)

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-5xl mx-auto">
      <AdminPageHeader
        title="Personal data"
        description="Find everything held about one person by email, then export, correct or delete it. Transcripts, payments and consent records are kept when data is deleted."
      />
      <form onSubmit={search} className="mt-6 flex gap-2 items-center">
        <SearchInput value={query} onChange={setQuery} placeholder="person@example.com" className="flex-1 max-w-md" />
        <AdminButton type="submit">Look up</AdminButton>
      </form>

      <div className="mt-6">
        {loading ? <InlineSkeleton rows={4} /> : data && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <p className="text-[14px] text-[#171C35]">
                {holdsAnything ? <>Records held for <span className="font-bold">{data.email}</span></> : <>Nothing is held for <span className="font-bold">{data.email}</span>.</>}
              </p>
              {holdsAnything && (
                <div className="flex flex-wrap gap-2">
                  <a href={`${API}/export?email=${encodeURIComponent(data.email)}`} className="inline-flex items-center px-4 py-2 rounded-[10px] text-[14px] font-bold bg-white border border-[#DFE2ED] text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] no-underline">
                    Export
                  </a>
                  <AdminButton variant="secondary" onClick={() => setDialog("correct")}>Correct</AdminButton>
                  <AdminButton variant="danger" onClick={() => setDialog("erase")}>Delete</AdminButton>
                </div>
              )}
            </div>
            {holdsAnything && <HeldData data={data} />}
          </>
        )}
      </div>

      {dialog === "correct" && data && <CorrectDialog data={data} busy={busy} onCancel={() => setDialog(null)} onConfirm={correct} />}
      {dialog === "erase" && data && <EraseDialog email={data.email} busy={busy} onCancel={() => setDialog(null)} onConfirm={erase} />}
    </div>
  )
}
