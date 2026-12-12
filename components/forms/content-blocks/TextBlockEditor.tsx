"use client"

import { useState } from "react"
import AiFieldBuilderModal from "@/components/forms/AiFieldBuilderModal"
import MiniRTE from "./MiniRTE"
import type { AiExpandContext, TextBlock } from "./types"

export default function TextBlockEditor({
  block, onChange, aiContext,
}: {
  block:     TextBlock
  onChange:  (b: TextBlock) => void
  aiContext?: AiExpandContext
}) {
  const [aiOpen, setAiOpen] = useState(false)

  return (
    <>
      <MiniRTE
        value={block.content}
        onChange={content => onChange({ ...block, content })}
        placeholder="Write rich text content…"
        onAiExpand={aiContext ? () => setAiOpen(true) : undefined}
      />
      {aiOpen && aiContext && (
        <AiFieldBuilderModal
          title="AI Builder — Lesson Content"
          kind="lesson"
          context={aiContext}
          currentValue={block.content}
          onGenerated={content => onChange({ ...block, content })}
          onClose={() => setAiOpen(false)}
        />
      )}
    </>
  )
}
