"use client"

import { useState } from "react"
import BlockCard from "./content-blocks/BlockCard"
import BlockPicker from "./content-blocks/BlockPicker"
import type { AiExpandContext, ContentBlock } from "./content-blocks/types"

export type {
  TextBlock, VideoBlock, ImageBlock, QuizVariant, QuizBlock, QuestionnaireBlock,
  AssignmentBlock, DocumentBlock, PdfBlock, SurveyBlock, DiagramBlock,
  ContentBlock, AiExpandContext,
} from "./content-blocks/types"

// ── Main ContentBlockEditor ───────────────────────────────────────────────────

export default function ContentBlockEditor({
  blocks,
  onChange,
  aiContext,
}: {
  blocks:   ContentBlock[]
  onChange: (blocks: ContentBlock[]) => void
  /** Course/chapter/lesson context to enable "Expand with AI" on text and
   *  assignment blocks. Omit to hide the action entirely (e.g. no AI keys
   *  configured, or the block editor is used somewhere without course
   *  context). */
  aiContext?: AiExpandContext
}) {
  const [pickerOpen, setPickerOpen] = useState(false)

  function addBlock(block: ContentBlock) {
    onChange([...blocks, block])
  }

  function updateBlock(index: number, block: ContentBlock) {
    const next = [...blocks]
    next[index] = block
    onChange(next)
  }

  function removeBlock(index: number) {
    onChange(blocks.filter((_, i) => i !== index))
  }

  function moveBlock(index: number, dir: -1 | 1) {
    const next = [...blocks]
    const target = index + dir
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }

  return (
    <div className="space-y-2">
      {blocks.map((block, i) => (
        <BlockCard
          key={block.id}
          block={block}
          index={i}
          total={blocks.length}
          onChange={b => updateBlock(i, b)}
          onRemove={() => removeBlock(i)}
          onMove={dir => moveBlock(i, dir)}
          aiContext={aiContext}
        />
      ))}

      <div className="relative">
        <button
          type="button"
          onClick={() => setPickerOpen(o => !o)}
          className="flex items-center gap-2 text-[12px] font-semibold text-[#6655DF] hover:text-[#2C2368] transition-colors cursor-pointer mt-1"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add content block
        </button>
        {pickerOpen && (
          <BlockPicker
            onPick={addBlock}
            onClose={() => setPickerOpen(false)}
          />
        )}
      </div>
    </div>
  )
}
