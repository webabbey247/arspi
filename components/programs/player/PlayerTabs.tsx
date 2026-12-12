"use client"

import { cn } from "@/lib/utils"
import type { TabKey } from "./types"

/** The player's tab strip, under the lesson title row. Resources and
 *  Instructors carry a count badge. */
export default function PlayerTabs({ active, onChange, resourceCount, instructorCount }: {
  active: TabKey
  onChange: (tab: TabKey) => void
  resourceCount: number
  instructorCount: number
}) {
  const tabs: { key: TabKey; label: string; badge?: number }[] = [
    { key: "lesson",      label: "Lesson" },
    { key: "overview",    label: "Overview" },
    { key: "assessments", label: "Assessments" },
    { key: "timetable",   label: "Timetable" },
    { key: "resources",   label: "Resources", badge: resourceCount },
    { key: "instructors", label: "Instructors", badge: instructorCount },
  ]

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6">
      <div className="flex items-center gap-1 overflow-x-auto -mb-px">
        {tabs.map(t => (
          <button
            key={t.key}
            type="button"
            onClick={() => onChange(t.key)}
            className={cn(
              "shrink-0 px-3.5 py-2.5 text-[14px] font-bold border-b-2 transition-colors cursor-pointer",
              active === t.key
                ? "border-[#6655DF] text-[#171C35]"
                : "border-transparent text-[#69708A] hover:text-[#171C35]",
            )}
          >
            {t.label}
            {t.badge !== undefined && t.badge > 0 && (
              <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#F0EFFA] text-[#69708A]">{t.badge}</span>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
