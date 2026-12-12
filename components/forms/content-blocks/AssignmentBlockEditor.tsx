"use client"

import { useState, useEffect } from "react"
import AiFieldBuilderModal from "@/components/forms/AiFieldBuilderModal"
import RubricPicker, { useRubricLibrary } from "@/components/rubrics/RubricPicker"
import MiniRTE from "./MiniRTE"
import { inputCls, type AiExpandContext, type AssignmentBlock } from "./types"

export default function AssignmentBlockEditor({
  block, onChange, aiContext,
}: {
  block:     AssignmentBlock
  onChange:  (b: AssignmentBlock) => void
  aiContext?: AiExpandContext
}) {
  const [aiOpen, setAiOpen] = useState(false)
  const library = useRubricLibrary()
  const rubric = block.rubricId ? library?.find(r => r.id === block.rubricId) ?? null : null

  // A rubric's total can change when it's edited into a new version. Keep the
  // block's points in step so learners see the right figure.
  useEffect(() => {
    if (rubric && block.points !== String(rubric.totalPoints)) {
      onChange({ ...block, points: String(rubric.totalPoints) })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rubric?.totalPoints])

  return (
    <div className="space-y-2">
      <input
        value={block.title}
        onChange={e => onChange({ ...block, title: e.target.value })}
        className={inputCls}
        placeholder="Assignment title e.g. Week 2 Reflection"
      />
      <MiniRTE
        value={block.instructions}
        onChange={instructions => onChange({ ...block, instructions })}
        placeholder="Instructions for this assignment…"
        onAiExpand={aiContext ? () => setAiOpen(true) : undefined}
      />
      {aiOpen && aiContext && (
        <AiFieldBuilderModal
          title="AI Builder — Assignment"
          kind="assignment"
          context={{ ...aiContext, blockTitle: block.title || undefined }}
          currentValue={block.instructions}
          onGenerated={instructions => onChange({ ...block, instructions })}
          onClose={() => setAiOpen(false)}
        />
      )}
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold text-[#69708A] uppercase tracking-[0.4px]">Submission type</label>
          <select
            value={block.submissionType}
            onChange={e => onChange({ ...block, submissionType: e.target.value as AssignmentBlock["submissionType"] })}
            className={inputCls}
          >
            <option value="none">No submission</option>
            <option value="text">Text response</option>
            <option value="file">File upload</option>
            <option value="link">Link / URL</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold text-[#69708A] uppercase tracking-[0.4px]">
            Points {block.rubricId ? "(from rubric)" : "(optional)"}
          </label>
          <input
            type="number"
            min="0"
            value={block.points}
            readOnly={!!block.rubricId}
            onChange={e => onChange({ ...block, points: e.target.value })}
            className={`${inputCls} ${block.rubricId ? "bg-[#F5F6FB] text-[#69708A] cursor-not-allowed" : ""}`}
            placeholder="e.g. 100"
          />
        </div>
      </div>
      <label className="flex items-start gap-2 rounded-[10px] border border-[#DFE2ED] bg-[#FAFAFF] px-3 py-2.5 cursor-pointer">
        <input
          type="checkbox"
          checked={!!block.isFinalProject}
          onChange={e => onChange({ ...block, isFinalProject: e.target.checked || undefined })}
          className="mt-0.5 w-4 h-4 accent-[#6655DF] cursor-pointer"
        />
        <span>
          <span className="block text-[12.5px] font-bold text-[#171C35]">Final project</span>
          <span className="block text-[11.5px] text-[#69708A]">
            When grading is on, this assignment&apos;s mark forms the project half of the course grade.
          </span>
        </span>
      </label>
      <div className="flex flex-col gap-1">
        <label className="text-[10px] font-bold text-[#69708A] uppercase tracking-[0.4px]">Rubric (optional)</label>
        <RubricPicker
          value={block.rubricId}
          selectCls={inputCls}
          emptyLabel="No rubric — accept or return by hand"
          onChange={(rubricId, picked) => {
            if (!rubricId) {
              const rest: AssignmentBlock = { ...block }
              delete rest.rubricId
              onChange(rest)
            } else {
              onChange({ ...block, rubricId, points: picked ? String(picked.totalPoints) : block.points })
            }
          }}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[10px] font-bold text-[#69708A] uppercase tracking-[0.4px]">Due (days after lesson — optional)</label>
        <input
          type="number"
          min="0"
          value={block.dueInDays}
          onChange={e => onChange({ ...block, dueInDays: e.target.value })}
          className={inputCls}
          placeholder="e.g. 3"
        />
      </div>
    </div>
  )
}
