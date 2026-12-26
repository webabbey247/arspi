"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { fmtUsd } from "@/lib/format"
import type { CancellationQuote } from "@/services/cancellation.service"

type Mode = "cancel" | "withdraw"

const endpoint = (slug: string) => `/api/student/programs/${slug}/cancellation`

/** "Cancel enrollment", plus the 14-day "Withdraw from this purchase" button
 *  for EU and UK buyers. Before confirming, the learner sees the refund and
 *  that access ends at once. */
export default function CancelEnrollment({ slug }: { slug: string }) {
  const [withdrawal, setWithdrawal] = useState<CancellationQuote["withdrawal"] | null>(null)
  const [open, setOpen]   = useState<Mode | null>(null)
  const [quote, setQuote] = useState<CancellationQuote | null>(null)
  const [busy, setBusy]   = useState(false)
  const router = useRouter()

  // Whether the withdrawal button applies, so it can show without a click.
  useEffect(() => {
    let live = true
    fetch(`${endpoint(slug)}?withdrawal=1`).then(r => r.ok ? r.json() : null)
      .then(d => { if (live && d) setWithdrawal(d.withdrawal) }).catch(() => {})
    return () => { live = false }
  }, [slug])

  async function start(mode: Mode) {
    setOpen(mode); setQuote(null)
    const res  = await fetch(`${endpoint(slug)}${mode === "withdraw" ? "?withdrawal=1" : ""}`)
    const data = await res.json().catch(() => ({}))
    if (!res.ok) { toast.error(data.error ?? "Could not work out the refund."); setOpen(null); return }
    setQuote(data)
  }

  async function confirm() {
    if (!open) return
    setBusy(true)
    try {
      const res  = await fetch(endpoint(slug), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true, withdrawal: open === "withdraw" }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(data.error ?? "Could not cancel. Please try again."); return }
      toast.success(open === "withdraw" ? "Withdrawal confirmed. We've emailed you a confirmation." : "Enrollment cancelled. We've emailed you a confirmation.")
      setOpen(null)
      router.refresh()
    } finally {
      setBusy(false)
    }
  }

  const endsOn = withdrawal?.endsAt
    ? new Date(withdrawal.endsAt).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" })
    : null

  return (
    <section className="rounded-[16px] border border-[#DFE2ED] bg-white px-4 py-4 sm:px-6">
      <h2 className="text-[14px] font-extrabold text-[#171C35]">Your enrollment</h2>
      {withdrawal?.available && (
        <div className="mt-3 rounded-[12px] bg-[#FAFAFF] border border-[#DFE2ED] px-4 py-3">
          <p className="text-[13px] text-[#171C35]">
            You have the right to withdraw from this purchase until {endsOn}, with a full refund.
          </p>
          <button
            type="button" onClick={() => start("withdraw")}
            className="mt-2 inline-flex h-9 items-center px-4 rounded-[10px] bg-[#171C35] text-white text-[13px] font-bold hover:bg-[#2C2368] cursor-pointer"
          >
            Withdraw from this purchase
          </button>
        </div>
      )}
      <p className="mt-3 text-[13px] text-[#69708A]">
        No longer want to take this program?{" "}
        <button type="button" onClick={() => start("cancel")} className="font-bold text-red-600 hover:text-red-700 underline cursor-pointer">
          Cancel enrollment
        </button>
      </p>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171C35]/40 px-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md">
            <h3 className="text-[16px] font-extrabold text-[#171C35] mb-3">
              {open === "withdraw" ? "Withdraw from this purchase?" : "Cancel your enrollment?"}
            </h3>
            {!quote ? <p className="text-[13px] text-[#69708A]">Working out your refund…</p> : <>
              <p className="text-[22px] font-extrabold text-[#171C35]">{quote.amount > 0 ? fmtUsd(quote.amount) : "No refund"}</p>
              <p className="mt-1 text-[13px] text-[#69708A]">{quote.explanation}</p>
              <p className="mt-3 text-[13px] text-[#171C35]">
                Your access to the course ends as soon as you confirm, and this can&apos;t be undone.
                {quote.amount > 0 && " The refund goes back to the card you paid with."}
              </p>
            </>}
            <div className="flex gap-2 justify-end mt-5">
              <button type="button" onClick={() => setOpen(null)} disabled={busy} className="px-4 py-2 rounded-[10px] text-[13px] font-semibold border border-[#DFE2ED] text-[#69708A] hover:bg-[#F5F6FB] cursor-pointer">Keep my enrollment</button>
              <button type="button" onClick={confirm} disabled={!quote || busy} className="px-4 py-2 rounded-[10px] text-[13px] font-semibold bg-red-600 text-white hover:bg-red-700 cursor-pointer disabled:opacity-50">
                {busy ? "Please wait…" : open === "withdraw" ? "Confirm withdrawal" : "Cancel enrollment"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
