"use client"

import { useState } from "react"
import MermaidDiagram from "@/components/ui/MermaidDiagram"
import { inputCls, type DiagramBlock } from "./types"

const DIAGRAM_PLACEHOLDER = `flowchart TD
  A[Applicant submits] --> B[Officer screens]
  B --> C{Above threshold?}
  C -- Yes --> D[Dean approves]
  C -- No --> E[Finance pays]
  D --> E`

export default function DiagramBlockEditor({ block, onChange }: { block: DiagramBlock; onChange: (b: DiagramBlock) => void }) {
  const [showPreview, setShowPreview] = useState(true)

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[10px] font-bold text-[#69708A] uppercase tracking-[0.4px]">
          Mermaid source
        </label>
        <button
          type="button"
          onClick={() => setShowPreview(v => !v)}
          className="text-[10.5px] font-semibold text-[#6655DF] hover:text-[#2C2368] uppercase tracking-[0.4px] cursor-pointer"
        >
          {showPreview ? "Hide preview" : "Show preview"}
        </button>
      </div>

      <textarea
        value={block.code}
        onChange={e => onChange({ ...block, code: e.target.value })}
        rows={7}
        spellCheck={false}
        className={`${inputCls} font-mono text-[12px] leading-[1.55] resize-y`}
        placeholder={DIAGRAM_PLACEHOLDER}
      />

      {showPreview && block.code.trim() && (
        <div className="rounded-[10px] border border-[#DFE2ED] bg-white p-3">
          <MermaidDiagram code={block.code} showSource />
        </div>
      )}

      <input
        value={block.caption}
        onChange={e => onChange({ ...block, caption: e.target.value })}
        className={inputCls}
        placeholder="Caption — also used as the diagram's description for screen readers"
      />
    </div>
  )
}
