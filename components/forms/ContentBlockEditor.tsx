"use client"

import { useState, useRef, useEffect } from "react"
import { useUploadThing } from "@/lib/uploadthing-client"
import Image from "next/image"
import AiFieldBuilderModal from "@/components/forms/AiFieldBuilderModal"
import MermaidDiagram from "@/components/ui/MermaidDiagram"
import RichTextEditor from "@/components/ui/RichTextEditor"
import RubricPicker, { useRubricLibrary } from "@/components/rubrics/RubricPicker"

// ── Types ─────────────────────────────────────────────────────────────────────

export type TextBlock         = { id: string; type: "text";          content: string }
export type VideoBlock        = { id: string; type: "video";         url: string; caption: string }
export type ImageBlock        = { id: string; type: "image";         url: string; caption: string }
/** One alternative phrasing of the same check, served when a learner gets the
 *  quiz wrong. Pre-authored rather than generated on demand: a retake has to
 *  be instant, and every question a student sees should have been reviewed. */
export type QuizVariant       = { question: string; options: string[]; correctIndex: number }
/** `explanation` is shown to a learner after a wrong answer. It is withheld
 *  from the curriculum sent to students and returned only by the answer check. */
export type QuizBlock         = { id: string; type: "quiz";          question: string; options: string[]; correctIndex: number; explanation?: string; variants?: QuizVariant[] }
export type QuestionnaireBlock= { id: string; type: "questionnaire"; title: string; questions: string[] }
/** `rubricId` points at a library rubric; when set, `points` mirrors the
 *  rubric's total and the submission is marked level by level against it. */
export type AssignmentBlock   = { id: string; type: "assignment";    title: string; instructions: string; submissionType: "text" | "file" | "link" | "none"; dueInDays: string; points: string; rubricId?: string; isFinalProject?: boolean }
export type DocumentBlock     = { id: string; type: "document";      url: string; title: string }
export type PdfBlock          = { id: string; type: "pdf";           url: string; title: string; fileName: string; fileSize: string }
export type SurveyBlock       = { id: string; type: "survey";        url: string; title: string }
/** Mermaid source rather than a rendered image — diagrams stay accurate,
 *  editable and themeable, which raster image models can't manage for
 *  labelled process flows. */
export type DiagramBlock      = { id: string; type: "diagram";       code: string; caption: string }

export type ContentBlock =
  | TextBlock
  | VideoBlock
  | ImageBlock
  | QuizBlock
  | QuestionnaireBlock
  | AssignmentBlock
  | DocumentBlock
  | PdfBlock
  | SurveyBlock
  | DiagramBlock

/** Surrounding course context threaded down from the program form so the
 *  "Expand with AI" action (on text/assignment blocks) can prompt with
 *  something more specific than the block's own content. Optional — when
 *  omitted, the AI action is simply not shown. */
export type AiExpandContext = {
  courseTitle:   string
  chapterTitle?: string
  lessonTitle?:  string
  lessonSummary?: string
}

function uid() {
  return Math.random().toString(36).slice(2, 10)
}

// ── Shared styles ─────────────────────────────────────────────────────────────

const inputCls = "w-full px-3 py-2 text-[13px] bg-white border border-[#DFE2ED] rounded-[10px] text-[#171C35] outline-none placeholder:text-[#8A90A6] focus:border-[#6655DF] transition-colors"

// ── Mini rich-text editor ─────────────────────────────────────────────────────

/**
 * The text editor used inside content blocks.
 *
 * Delegates to the shared RichTextEditor rather than carrying a reduced
 * toolbar of its own. It previously offered bold, italic and a bullet list —
 * no headings, no links, no numbered lists, no quote — which meant lesson
 * prose was the least capable text in the product despite being the text
 * learners actually read. One editor, one toolbar, one place to change it.
 */
function MiniRTE({
  value, onChange, placeholder, onAiExpand,
}: {
  value:       string
  onChange:    (v: string) => void
  placeholder?: string
  /** Opens the shared AI builder modal — loading and error state live there,
   *  not here. */
  onAiExpand?: () => void
}) {
  return (
    <RichTextEditor
      value={value}
      onChange={onChange}
      placeholder={placeholder ?? "Write content…"}
      minHeight={160}
      toolbarExtra={onAiExpand && (
        <button
          type="button"
          onClick={onAiExpand}
          className="mt-0.5 flex shrink-0 items-center gap-1 rounded-[6px] px-2 py-1 text-[10.5px] font-semibold text-[#6655DF] transition-colors hover:bg-[#6655DF]/10 cursor-pointer"
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/></svg>
          {value.trim() ? "Expand with AI" : "Write with AI"}
        </button>
      )}
    />
  )
}

// ── Individual block editors ───────────────────────────────────────────────────

function TextBlockEditor({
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

function VideoBlockEditor({ block, onChange }: { block: VideoBlock; onChange: (b: VideoBlock) => void }) {
  return (
    <div className="space-y-2">
      <input
        value={block.url}
        onChange={e => onChange({ ...block, url: e.target.value })}
        className={inputCls}
        placeholder="https://youtu.be/... or https://vimeo.com/..."
      />
      <input
        value={block.caption}
        onChange={e => onChange({ ...block, caption: e.target.value })}
        className={inputCls}
        placeholder="Caption (optional)"
      />
    </div>
  )
}

const DIAGRAM_PLACEHOLDER = `flowchart TD
  A[Applicant submits] --> B[Officer screens]
  B --> C{Above threshold?}
  C -- Yes --> D[Dean approves]
  C -- No --> E[Finance pays]
  D --> E`

function DiagramBlockEditor({ block, onChange }: { block: DiagramBlock; onChange: (b: DiagramBlock) => void }) {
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

function ImageBlockEditor({ block, onChange }: { block: ImageBlock; onChange: (b: ImageBlock) => void }) {
  const [uploading, setUploading] = useState(false)
  const { startUpload } = useUploadThing("imageUploader")
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const res = await startUpload([file])
      if (res?.[0]?.url) onChange({ ...block, url: res[0].url })
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  return (
    <div className="space-y-2">
      {block.url ? (
        <div className="relative w-full h-36 rounded-[10px] overflow-hidden border border-[#DFE2ED] bg-[#F5F6FB]">
          <Image src={block.url} alt="block" fill className="object-cover" />
          <button
            type="button"
            onClick={() => onChange({ ...block, url: "" })}
            className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 cursor-pointer"
          >
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-[10px] text-[13px] font-semibold border border-dashed border-[#DFE2ED] text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] disabled:opacity-50 transition-colors cursor-pointer"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          {uploading ? "Uploading…" : "Upload image"}
        </button>
      )}
      <input
        value={block.caption}
        onChange={e => onChange({ ...block, caption: e.target.value })}
        className={inputCls}
        placeholder="Caption (optional)"
      />
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
    </div>
  )
}

function QuizBlockEditor({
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
      if (!res.ok) { alert(d.error ?? "Could not draft variants."); return }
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

function QuestionnaireBlockEditor({ block, onChange }: { block: QuestionnaireBlock; onChange: (b: QuestionnaireBlock) => void }) {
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

function AssignmentBlockEditor({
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

function DocumentBlockEditor({ block, onChange }: { block: DocumentBlock; onChange: (b: DocumentBlock) => void }) {
  return (
    <div className="space-y-2">
      <input
        value={block.title}
        onChange={e => onChange({ ...block, title: e.target.value })}
        className={inputCls}
        placeholder="Document title (e.g. Course Reading Material)"
      />
      <input
        value={block.url}
        onChange={e => onChange({ ...block, url: e.target.value })}
        className={inputCls}
        placeholder="https://docs.google.com/... or https://dropbox.com/..."
      />
      <p className="text-[11px] text-[#8A90A6]">Supports Google Docs, Google Sheets, Dropbox, OneDrive and similar sharing links.</p>
    </div>
  )
}

function PdfBlockEditor({ block, onChange }: { block: PdfBlock; onChange: (b: PdfBlock) => void }) {
  const [uploading, setUploading] = useState(false)
  const [error, setError]         = useState("")
  const { startUpload }           = useUploadThing("pdfUploader")
  const inputRef                  = useRef<HTMLInputElement>(null)

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError("")

    if (file.size > 25 * 1024 * 1024) {
      setError("File exceeds 25 MB limit.")
      if (inputRef.current) inputRef.current.value = ""
      return
    }

    setUploading(true)
    try {
      const res = await startUpload([file])
      if (res?.[0]?.url) {
        onChange({
          ...block,
          url:      res[0].url,
          fileName: file.name,
          fileSize: (file.size / (1024 * 1024)).toFixed(2) + " MB",
        })
      }
    } catch {
      setError("Upload failed. Please try again.")
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  return (
    <div className="space-y-2">
      <input
        value={block.title}
        onChange={e => onChange({ ...block, title: e.target.value })}
        className={inputCls}
        placeholder="PDF title (e.g. Module Handbook)"
      />

      {block.url ? (
        <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-[10px] border border-[#DFE2ED] bg-[#FAFAFF]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[8px] bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-[#171C35] truncate">{block.fileName || "PDF File"}</p>
              {block.fileSize && <p className="text-[11px] text-[#8A90A6]">{block.fileSize}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChange({ ...block, url: "", fileName: "", fileSize: "" })}
            className="w-6 h-6 rounded-full flex items-center justify-center text-[#8A90A6] hover:bg-red-50 hover:text-red-500 shrink-0 cursor-pointer transition-colors"
          >
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-[10px] text-[13px] font-semibold border border-dashed border-[#DFE2ED] text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] disabled:opacity-50 transition-colors cursor-pointer"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          {uploading ? "Uploading…" : "Upload PDF (max 25 MB)"}
        </button>
      )}

      {error && <p className="text-[11px] text-red-500">{error}</p>}
      <input ref={inputRef} type="file" accept="application/pdf" className="hidden" onChange={handleFile} />
    </div>
  )
}

function SurveyBlockEditor({ block, onChange }: { block: SurveyBlock; onChange: (b: SurveyBlock) => void }) {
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

// ── Block type metadata ───────────────────────────────────────────────────────

const BLOCK_TYPES: {
  type:    ContentBlock["type"]
  label:   string
  icon:    React.ReactNode
  create:  () => ContentBlock
}[] = [
  {
    type:  "text",
    label: "Text Editor",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>,
    create: () => ({ id: uid(), type: "text", content: "" }),
  },
  {
    type:  "video",
    label: "Video Block",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>,
    create: () => ({ id: uid(), type: "video", url: "", caption: "" }),
  },
  {
    type:  "image",
    label: "Image Block",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>,
    create: () => ({ id: uid(), type: "image", url: "", caption: "" }),
  },
  {
    type:  "diagram",
    label: "Diagram",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="5" rx="1"/><rect x="14" y="16" width="7" height="5" rx="1"/><path d="M6.5 8v5a3 3 0 0 0 3 3h4.5"/></svg>,
    create: () => ({ id: uid(), type: "diagram", code: "", caption: "" }),
  },
  {
    type:  "document",
    label: "Document",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>,
    create: () => ({ id: uid(), type: "document", url: "", title: "" }),
  },
  {
    type:  "pdf",
    label: "PDF",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 13h1a2 2 0 0 0 0-4H9v6"/><path d="M14 13h2"/><path d="M14 17h2"/><path d="M14 9h1"/></svg>,
    create: () => ({ id: uid(), type: "pdf", url: "", title: "", fileName: "", fileSize: "" }),
  },
  {
    type:  "quiz",
    label: "Quiz",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>,
    create: () => ({ id: uid(), type: "quiz", question: "", options: ["", ""], correctIndex: 0 }),
  },
  {
    type:  "questionnaire",
    label: "Questionnaire",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
    create: () => ({ id: uid(), type: "questionnaire", title: "", questions: [""] }),
  },
  {
    type:  "survey",
    label: "Survey / Form",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="7" y1="8" x2="9" y2="8"/><line x1="7" y1="12" x2="9" y2="12"/><line x1="12" y1="8" x2="17" y2="8"/><line x1="12" y1="12" x2="17" y2="12"/></svg>,
    create: () => ({ id: uid(), type: "survey", url: "", title: "" }),
  },
  {
    type:  "assignment",
    label: "Assignment",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>,
    create: () => ({ id: uid(), type: "assignment", title: "", instructions: "", submissionType: "text", dueInDays: "", points: "" }),
  },
]

const TYPE_LABELS: Record<ContentBlock["type"], string> = {
  text:          "Text",
  video:         "Video",
  image:         "Image",
  diagram:       "Diagram",
  document:      "Document",
  pdf:           "PDF",
  quiz:          "Quiz",
  questionnaire: "Questionnaire",
  survey:        "Survey / Form",
  assignment:    "Assignment",
}

const TYPE_COLORS: Record<ContentBlock["type"], string> = {
  text:          "bg-blue-50 text-blue-600 border-blue-200",
  video:         "bg-purple-50 text-purple-600 border-purple-200",
  image:         "bg-green-50 text-green-600 border-green-200",
  diagram:       "bg-cyan-50 text-cyan-600 border-cyan-200",
  document:      "bg-sky-50 text-sky-600 border-sky-200",
  pdf:           "bg-red-50 text-red-500 border-red-200",
  quiz:          "bg-amber-50 text-amber-600 border-amber-200",
  questionnaire: "bg-pink-50 text-pink-600 border-pink-200",
  survey:        "bg-teal-50 text-teal-600 border-teal-200",
  assignment:    "bg-indigo-50 text-indigo-600 border-indigo-200",
}

// ── Floating block picker ─────────────────────────────────────────────────────

function BlockPicker({ onPick, onClose }: { onPick: (b: ContentBlock) => void; onClose: () => void }) {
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

// ── Single block card ─────────────────────────────────────────────────────────

function BlockCard({
  block,
  index,
  total,
  onChange,
  onRemove,
  onMove,
  aiContext,
}: {
  block:    ContentBlock
  index:    number
  total:    number
  onChange: (b: ContentBlock) => void
  onRemove: () => void
  onMove:   (dir: -1 | 1) => void
  aiContext?: AiExpandContext
}) {
  const [collapsed, setCollapsed] = useState(false)
  const meta = BLOCK_TYPES.find(bt => bt.type === block.type)!

  return (
    <div className="border border-[#DFE2ED] rounded-[10px] bg-white overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-[#FAFAFF] border-b border-[#DFE2ED]">
        <div className="flex items-center gap-2">
          <span className={`w-6 h-6 rounded-[6px] flex items-center justify-center border text-[10px] ${TYPE_COLORS[block.type]}`}>
            {meta.icon}
          </span>
          <span className="text-[11px] font-bold text-[#69708A] uppercase tracking-wide">{TYPE_LABELS[block.type]}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            className="w-6 h-6 flex items-center justify-center rounded text-[#8A90A6] hover:bg-[#DFE2ED] disabled:opacity-30 cursor-pointer disabled:cursor-default transition-colors"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="18 15 12 9 6 15"/></svg>
          </button>
          <button
            type="button"
            disabled={index === total - 1}
            onClick={() => onMove(1)}
            className="w-6 h-6 flex items-center justify-center rounded text-[#8A90A6] hover:bg-[#DFE2ED] disabled:opacity-30 cursor-pointer disabled:cursor-default transition-colors"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <button
            type="button"
            onClick={() => setCollapsed(c => !c)}
            className="w-6 h-6 flex items-center justify-center rounded text-[#8A90A6] hover:bg-[#DFE2ED] cursor-pointer transition-colors"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" style={{ transform: collapsed ? "rotate(-90deg)" : undefined, transition: "transform 0.15s" }}><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="w-6 h-6 flex items-center justify-center rounded text-[#8A90A6] hover:bg-red-50 hover:text-red-500 cursor-pointer transition-colors"
          >
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="px-3 py-3">
          {block.type === "text"          && <TextBlockEditor          block={block} onChange={b => onChange(b)} aiContext={aiContext} />}
          {block.type === "video"         && <VideoBlockEditor         block={block} onChange={b => onChange(b)} />}
          {block.type === "image"         && <ImageBlockEditor         block={block} onChange={b => onChange(b)} />}
          {block.type === "diagram"       && <DiagramBlockEditor       block={block} onChange={b => onChange(b)} />}
          {block.type === "document"      && <DocumentBlockEditor      block={block} onChange={b => onChange(b)} />}
          {block.type === "pdf"           && <PdfBlockEditor           block={block} onChange={b => onChange(b)} />}
          {block.type === "quiz"          && <QuizBlockEditor          block={block} onChange={b => onChange(b)} aiContext={aiContext} />}
          {block.type === "questionnaire" && <QuestionnaireBlockEditor block={block} onChange={b => onChange(b)} />}
          {block.type === "survey"        && <SurveyBlockEditor        block={block} onChange={b => onChange(b)} />}
          {block.type === "assignment"    && <AssignmentBlockEditor    block={block} onChange={b => onChange(b)} aiContext={aiContext} />}
        </div>
      )}
    </div>
  )
}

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
