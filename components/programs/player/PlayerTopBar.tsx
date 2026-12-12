"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { fmtMins } from "@/lib/lesson-duration"
import { TickProgress } from "@/components/ui/TickProgress"
import { Icon } from "./icons"
import { CertificateDownload, ProgressRing } from "./ui"
import type { Certificate } from "./types"

type Props = {
  title: string
  backHref: string
  isPreview: boolean
  pct: number
  /** The enrolment is complete. */
  completed: boolean
  allLessonsDone: boolean
  doneCount: number
  totalLessons: number
  /** Estimated minutes of content in lessons not yet done. */
  minutesLeft: number
  certificate: Certificate | null
  railOpen: boolean
  onToggleRail: () => void
  onOpenDrawer: () => void
}

/** The player's header: back link, title, progress popover and the course
 *  content toggles (collapse on desktop, drawer on mobile). */
export default function PlayerTopBar({
  title, backHref, isPreview, pct, completed, allLessonsDone, doneCount, totalLessons,
  minutesLeft, certificate, railOpen, onToggleRail, onOpenDrawer,
}: Props) {
  const [progressOpen, setProgressOpen] = useState(false)
  const progressRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!progressOpen) return
    function onDown(e: MouseEvent) {
      if (!progressRef.current?.contains(e.target as Node)) setProgressOpen(false)
    }
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") setProgressOpen(false) }
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [progressOpen])

  return (
    <header className="shrink-0 h-14 flex items-center gap-2 sm:gap-3 px-3 sm:px-4 bg-[#12163A] border-b border-white/10">
      <Link
        href={backHref}
        className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[9px] text-[12px] font-semibold text-white/70 hover:text-white hover:bg-white/10 transition-colors"
      >
        {Icon.back}
        <span className="hidden sm:inline">{isPreview ? "Back to programme" : "Course home"}</span>
      </Link>

      <div className="w-px h-5 bg-white/15 shrink-0 hidden sm:block" />

      <h1 className="flex-1 min-w-0 text-[14px] font-bold text-white truncate">{title}</h1>

      {/* Progress */}
      <div ref={progressRef} className="relative shrink-0">
        <button
          type="button"
          onClick={() => setProgressOpen(o => !o)}
          aria-haspopup="dialog"
          aria-expanded={progressOpen}
          className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
        >
          <span className="relative flex items-center justify-center">
            <ProgressRing pct={pct} done={completed} />
            <span className="absolute text-[9px] font-extrabold text-white">{pct}</span>
          </span>
          <span className="hidden sm:inline text-[12px] font-semibold text-white/85">Your progress</span>
        </button>

        {progressOpen && (
          <div role="dialog" className="absolute right-0 top-[calc(100%+8px)] z-30 w-66 bg-white rounded-[14px] shadow-[0_18px_44px_rgba(5,8,26,0.4)] border border-[#DFE2ED] p-4">
            <p className="text-[12px] font-bold text-[#171C35]">
              {doneCount} of {totalLessons} lessons complete
            </p>
            <TickProgress value={pct} ticks={30} tone={completed ? "success" : "brand"} className="mt-2" />
            <p className="text-[11px] text-[#8A90A6] mt-2">
              {completed
                ? "Programme complete — your certificate is ready."
                : allLessonsDone
                ? "Every lesson is done. The course completes once your work is marked and passed."
                : `${totalLessons - doneCount} to go · about ${fmtMins(minutesLeft)} of content left`}
            </p>
            {certificate && (
              <CertificateDownload
                verifyCode={certificate.verifyCode}
                className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[10px] text-[12px]"
              />
            )}
          </div>
        )}
      </div>

      {/* Rail toggles */}
      <button
        type="button"
        onClick={onToggleRail}
        aria-label={railOpen ? "Hide course content" : "Show course content"}
        className="hidden lg:flex shrink-0 w-8 h-8 items-center justify-center rounded-[9px] text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
      >
        {Icon.panel}
      </button>
      <button
        type="button"
        onClick={onOpenDrawer}
        className="lg:hidden shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[9px] text-[12px] font-semibold bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
      >
        {Icon.panel}
        <span className="hidden sm:inline">Content</span>
      </button>
    </header>
  )
}
