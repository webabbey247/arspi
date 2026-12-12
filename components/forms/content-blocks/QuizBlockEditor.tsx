"use client"

import { useState } from "react"
import { toast } from "sonner"
import { inputCls, type AiExpandContext, type QuizBlock, type QuizVariant } from "./types"

export default function QuizBlockEditor({
  block, onChange, aiContext,
}: {
  block: QuizBlock
  onChange: (b: QuizBlock) => void
  aiContext?: AiExpandContext
}) {
  const [drafting, setDrafting] = useState(false)
  const variants = block.variants ?? []

  /** Variants are written here, not generated when a learner retakes: the
   *  retake has to be instant, the cost stays bounded, and you get to review
   *  every question before anyone sits it. */
  async function draftVariants() {
    if (!block.question.trim() || block.options.some(o => !o.trim())) return
    setDrafting(true)
    try {
      const res = await fetch("/api/programs/ai-generate/quiz-variants", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider:     "anthropic",
          courseTitle:  aiContext?.courseTitle,
          chapterTitle: aiContext?.chapterTitle,
          lessonTitle:  aiContext?.lessonTitle,
          lessonText:   aiContext?.lessonSummary,
          question:     block.question,
          options:      block.options,
          correctIndex: block.correctIndex,
          count:        3,
        }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(d.error ?? "Could not draft variants."); return }
      onChange({ ...block, variants: [...variants, ...(d.variants as QuizVariant[])] })
    } finally {
      setDrafting(false)
    }
  }

  function setOption(i: number, val: string) {
    const opts = [...block.options]
    opts[i] = val
    onChange({ ...block, options: opts })
  }
  function addOption() {
    onChange({ ...block, options: [...block.options, ""] })
  }
  function removeOption(i: number) {
    const opts = block.options.filter((_, j) => j !== i)
    const correct = block.correctIndex >= opts.length ? Math.max(0, opts.length - 1) : block.correctIndex
    onChange({ ...block, options: opts, correctIndex: correct })
  }

  return (
    <div className="space-y-2">
      <input
        value={block.question}
        onChange={e => onChange({ ...block, question: e.target.value })}
        className={inputCls}
        placeholder="Enter quiz question…"
      />
      <div className="space-y-1.5">
        {block.options.map((opt, i) => (
          <div key={i} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChange({ ...block, correctIndex: i })}
              className={`w-5 h-5 rounded-full border-2 shrink-0 transition-colors cursor-pointer flex items-center justify-center ${block.correctIndex === i ? "border-[#6655DF] bg-[#6655DF]" : "border-[#D8DAE5]"}`}
            >
              {block.correctIndex === i && <span className="w-2 h-2 rounded-full bg-white block" />}
            </button>
            <input
              value={opt}
              onChange={e => setOption(i, e.target.value)}
              className={`${inputCls} flex-1`}
              placeholder={`Option ${i + 1}`}
            />
            {block.options.length > 2 && (
              <button type="button" onClick={() => removeOption(i)} className="w-7 h-8 flex items-center justify-center rounded-[8px] border border-red-200 bg-red-50 text-red-500 hover:bg-red-100 shrink-0 cursor-pointer">
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            )}
          </div>
        ))}
      </div>
      <button type="button" onClick={addOption} className="flex items-center gap-1.5 text-[12px] font-semibold text-[#6655DF] hover:text-[#2C2368] transition-colors cursor-pointer mt-1">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        Add option
      </button>
      <p className="text-[11px] text-[#8A90A6]">Click the circle next to the correct answer. Options are shuffled for each learner attempt.</p>

      <div className="pt-1">
        <label className="block text-[12px] font-bold text-[#171C35] mb-1">Explanation for a wrong answer</label>
        <textarea
          value={block.explanation ?? ""}
          onChange={e => onChange({ ...block, explanation: e.target.value })}
          rows={2}
          className={`${inputCls} resize-y`}
          placeholder="Why the correct answer is right, so a learner who got it wrong understands the point."
        />
        <p className="text-[11px] text-[#8A90A6] mt-0.5">Optional. Shown after a wrong answer, including on retake questions.</p>
      </div>

      {/* Retake variants */}
      <div className="mt-3 pt-3 border-t border-[#F0EFFA]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[12px] font-bold text-[#171C35]">Retake questions</p>
            <p className="text-[11px] text-[#8A90A6] mt-0.5">
              {variants.length === 0
                ? "Without these, a wrong answer just re-asks the same question."
                : `${variants.length} alternative${variants.length === 1 ? "" : "s"} — served one at a time after a wrong answer.`}
            </p>
          </div>
          <button
            type="button"
            onClick={draftVariants}
            disabled={drafting || !block.question.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] text-[12px] font-semibold border border-[#6655DF] text-[#6655DF] hover:bg-[#EEECFF] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors shrink-0"
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2z"/></svg>
            {drafting ? "Drafting…" : "Draft with AI"}
          </button>
        </div>

        {variants.length > 0 && (
          <ul className="mt-2.5 space-y-1.5">
            {variants.map((v, i) => (
              <li key={i} className="flex items-start gap-2 rounded-[9px] border border-[#DFE2ED] bg-[#FAFAFF] px-3 py-2">
                <span className="text-[10px] font-bold text-[#8A90A6] mt-0.5 shrink-0">{i + 1}.</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-semibold text-[#171C35]">{v.question}</span>
                  <span className="block text-[11px] text-[#8A90A6] mt-0.5 truncate">
                    Answer: {v.options[v.correctIndex] ?? "—"}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onChange({ ...block, variants: variants.filter((_, j) => j !== i) })}
                  aria-label={`Remove variant ${i + 1}`}
                  className="w-6 h-6 flex items-center justify-center rounded-full text-[#8A90A6] hover:bg-red-50 hover:text-red-500 cursor-pointer shrink-0"
                >
                  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
