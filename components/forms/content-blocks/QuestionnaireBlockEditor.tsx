"use client"

import { inputCls, type QuestionnaireBlock } from "./types"

export default function QuestionnaireBlockEditor({ block, onChange }: { block: QuestionnaireBlock; onChange: (b: QuestionnaireBlock) => void }) {
  function setQ(i: number, val: string) {
    const qs = [...block.questions]
    qs[i] = val
    onChange({ ...block, questions: qs })
  }
  function removeQ(i: number) {
    onChange({ ...block, questions: block.questions.filter((_, j) => j !== i) })
  }

  return (
    <div className="space-y-2">
      <input
        value={block.title}
        onChange={e => onChange({ ...block, title: e.target.value })}
        className={inputCls}
        placeholder="Questionnaire title (e.g. Reflection Questions)"
      />
      <div className="space-y-1.5">
        {block.questions.map((q, i) => (
          <div key={i} className="flex gap-2">
            <input
              value={q}
              onChange={e => setQ(i, e.target.value)}
              className={`${inputCls} flex-1`}
              placeholder={`Question ${i + 1}`}
            />
            {block.questions.length > 1 && (
              <button type="button" onClick={() => removeQ(i)} className="w-7 h-8 flex items-center justify-center rounded-[8px] border border-red-200 bg-red-50 text-red-500 hover:bg-red-100 shrink-0 cursor-pointer">
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            )}
          </div>
        ))}
      </div>
      <button type="button" onClick={() => onChange({ ...block, questions: [...block.questions, ""] })} className="flex items-center gap-1.5 text-[12px] font-semibold text-[#6655DF] hover:text-[#2C2368] transition-colors cursor-pointer mt-1">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        Add question
      </button>
    </div>
  )
}
