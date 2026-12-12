"use client"

import { inputCls, type SurveyBlock } from "./types"

export default function SurveyBlockEditor({ block, onChange }: { block: SurveyBlock; onChange: (b: SurveyBlock) => void }) {
  return (
    <div className="space-y-2">
      <input
        value={block.title}
        onChange={e => onChange({ ...block, title: e.target.value })}
        className={inputCls}
        placeholder="Survey title (e.g. Post-lesson Feedback)"
      />
      <input
        value={block.url}
        onChange={e => onChange({ ...block, url: e.target.value })}
        className={inputCls}
        placeholder="https://forms.google.com/... or https://typeform.com/..."
      />
      <p className="text-[11px] text-[#8A90A6]">Supports Google Forms, Typeform, SurveyMonkey and any embeddable form link.</p>
    </div>
  )
}
