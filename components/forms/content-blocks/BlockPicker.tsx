"use client"

import { useRef, useEffect } from "react"
import { BLOCK_TYPES } from "./block-catalog"
import { TYPE_COLORS, type ContentBlock } from "./types"

// ── Floating block picker ─────────────────────────────────────────────────────

export default function BlockPicker({ onPick, onClose }: { onPick: (b: ContentBlock) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [onClose])

  return (
    <div
      ref={ref}
      className="absolute left-0 bottom-full mb-2 z-50 bg-white border border-[#DFE2ED] rounded-xl shadow-xl p-3 w-80"
    >
      <p className="text-[10px] font-bold text-[#8A90A6] uppercase tracking-widest mb-2.5 px-1">Add Content Block</p>
      <div className="flex flex-wrap gap-1.5">
        {BLOCK_TYPES.map(bt => (
          <button
            key={bt.type}
            type="button"
            onClick={() => { onPick(bt.create()); onClose() }}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-[8px] text-[12px] text-[#171C35] hover:bg-[#F5F6FB] transition-colors cursor-pointer border border-[#DFE2ED] hover:border-[#6655DF]"
          >
            <span className={`w-5 h-5 rounded-[5px] flex items-center justify-center border ${TYPE_COLORS[bt.type]}`}>
              {bt.icon && <span className="scale-[0.75] flex">{bt.icon}</span>}
            </span>
            {bt.label}
          </button>
        ))}
      </div>
    </div>
  )
}
