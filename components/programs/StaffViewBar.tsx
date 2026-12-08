"use client"

import { useEffect, useState } from "react"
import { publicPreviewHref, studentPreviewHref } from "@/lib/program-preview-links"

/**
 * Shown on the live public programme page to the staff who could preview it
 * (any admin, or the programme's instructor) when they arrive without going
 * through "Preview as…". Offers the same two views as the preview bar.
 *
 * Runs in the browser so the public page itself stays static and cached;
 * everyone else gets nothing rendered at all.
 */
export default function StaffViewBar({ slug }: { slug: string }) {
  const [role, setRole] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    ;(async () => {
      try {
        const me = await fetch("/api/auth/me").then(r => (r.ok ? r.json() : null))
        const r  = me?.role
        if (r !== "ADMIN" && r !== "INSTRUCTOR") return
        const access = await fetch(`/api/preview/access?slug=${encodeURIComponent(slug)}`).then(x => x.json())
        if (live && access?.allowed) setRole(r)
      } catch {
        // No bar is the safe default.
      }
    })()
    return () => { live = false }
  }, [slug])

  if (!role) return null

  const tab = "px-3 py-1 rounded-[7px] text-[12px] font-bold transition-colors no-underline text-white/85 hover:text-white hover:bg-white/10"
  return (
    <div
      role="region" aria-label="Staff view"
      className="w-full bg-[linear-gradient(90deg,#2C2368,#6655DF)] text-white px-3 sm:px-4 py-2 flex flex-wrap items-center gap-x-3 gap-y-2"
    >
      <span className="text-[11px] tracking-[0.12em] uppercase font-extrabold text-white/70">Staff</span>
      <span className="text-[12px] text-white/85 min-w-0">You&apos;re seeing the live page. Preview as:</span>
      {/* Plain anchors: the public option goes through a route handler that
          sets the Draft Mode cookie, which a client navigation would skip. */}
      <nav aria-label="Preview as" className="flex items-center gap-0.5 p-0.5 rounded-[9px] bg-white/10">
        <a href={publicPreviewHref(slug)} className={tab}>Public visitor</a>
        <a href={studentPreviewHref(role, slug)} className={tab}>Student</a>
      </nav>
    </div>
  )
}
