"use client"

import { useState } from "react"
import Image from "next/image"
import { sanitizeHtml } from "@/lib/sanitize"
import type { ContentBlock } from "@/components/forms/ContentBlockEditor"
import MermaidDiagram from "@/components/ui/MermaidDiagram"
import AssignmentSubmitter, { type AssignmentSubmitResult } from "@/components/programs/AssignmentSubmitter"

// ── Helpers ──────────────────────────────────────────────────────────────────

function toEmbedUrl(url: string): string | null {
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([\w-]+)/)
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`
  const vimeo = url.match(/vimeo\.com\/(\d+)/)
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`
  return null
}

const panelCls = "rounded-[12px] border border-[#DFE2ED] bg-white overflow-hidden"
const labelCls = "px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8A90A6] bg-[#FAFAFF] border-b border-[#DFE2ED]"

/** Shared by every rich-text field in a block (lesson text, assignment
 *  instructions). Matches the player page's own prose scale so the viewer
 *  never reads as a different typeface from the lesson around it. */
const proseCls = "text-[14px] leading-relaxed [&_ul]:list-disc [&_ul]:ml-5 [&_ol]:list-decimal [&_ol]:ml-5 [&_p]:mb-2 last:[&_p]:mb-0 [&_strong]:font-bold [&_a]:text-[#6655DF] [&_a]:underline"

// ── Blocks ───────────────────────────────────────────────────────────────────

function TextBlockView({ block }: { block: Extract<ContentBlock, { type: "text" }> }) {
  if (!block.content?.trim()) return null
  return (
    <div
      className={`${proseCls} text-[#171C35]`}
      dangerouslySetInnerHTML={{ __html: sanitizeHtml(block.content) }}
    />
  )
}

function VideoBlockView({ block }: { block: Extract<ContentBlock, { type: "video" }> }) {
  if (!block.url) return null
  const embed = toEmbedUrl(block.url)
  return (
    <div className={panelCls}>
      <div className="aspect-video bg-black">
        {embed ? (
          <iframe src={embed} className="w-full h-full" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
        ) : (
          <video controls src={block.url} className="w-full h-full" />
        )}
      </div>
      {block.caption && <p className="px-4 py-2.5 text-[12px] text-[#69708A]">{block.caption}</p>}
    </div>
  )
}

function DiagramBlockView({ block }: { block: Extract<ContentBlock, { type: "diagram" }> }) {
  if (!block.code.trim()) return null
  return (
    <div className={panelCls}>
      <div className="px-4 py-4">
        {/* showSource stays off for students — a parser error is an authoring
            bug, not something a learner can act on. */}
        <MermaidDiagram code={block.code} />
      </div>
      {block.caption && <p className="px-4 pb-2.5 text-[12px] text-[#69708A]">{block.caption}</p>}
    </div>
  )
}

function ImageBlockView({ block }: { block: Extract<ContentBlock, { type: "image" }> }) {
  if (!block.url) return null
  return (
    <div className={panelCls}>
      <div className="relative w-full aspect-video bg-[#F5F6FB]">
        <Image src={block.url} alt={block.caption || "Lesson image"} fill className="object-cover" />
      </div>
      {block.caption && <p className="px-4 py-2.5 text-[12px] text-[#69708A]">{block.caption}</p>}
    </div>
  )
}

function FileLinkView({
  href, title, sub, icon,
}: { href: string; title: string; sub?: string; icon: React.ReactNode }) {
  return (
    <a
      href={href} target="_blank" rel="noopener noreferrer"
      className="flex items-center gap-3 px-4 py-3 rounded-[12px] border border-[#DFE2ED] bg-white hover:border-[#6655DF] transition-colors"
    >
      <div className="w-9 h-9 rounded-[9px] bg-[#EEECFF] text-[#6655DF] flex items-center justify-center shrink-0">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-bold text-[#171C35] truncate">{title}</p>
        {sub && <p className="text-[11px] text-[#8A90A6]">{sub}</p>}
      </div>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-[#8A90A6] shrink-0">
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" />
      </svg>
    </a>
  )
}

const docIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
)

export type QuizAnswerResult = { correct: boolean; explanation?: string | null }

/** A random display order for `n` options: `order[k]` is the authored index of
 *  the option shown in position k. The server still checks the authored index. */
function shuffledOrder(n: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

function QuizBlockView({
  block, passed, onAnswer,
}: {
  block:     Extract<ContentBlock, { type: "quiz" }>
  passed:    boolean
  onAnswer?: (selectedIndex: number, variantIndex: number) => Promise<QuizAnswerResult>
}) {
  /** Authored index of the chosen option (not its on-screen position). */
  const [selected, setSelected]     = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [wrong, setWrong]           = useState(false)
  const [explanation, setExplanation] = useState<string | null>(null)
  /** 0 is the authored question; 1..n are its alternative phrasings. */
  const [variant, setVariant]       = useState(0)

  const variants  = block.variants ?? []
  const current   = variant === 0 ? block : variants[variant - 1]
  const hasMore   = variant < variants.length
  const options   = current?.options ?? []

  // Options are reshuffled for every attempt, so a retry can't be answered by
  // remembering a position. Only the learner's player shuffles; the read-only
  // admin view keeps the authored order.
  const [order, setOrder] = useState<number[]>(() =>
    onAnswer ? shuffledOrder(options.length) : options.map((_, i) => i))
  const shown = order.length === options.length ? order : options.map((_, i) => i)

  if (!block.question) return null

  if (passed) {
    return (
      <div className={panelCls}>
        <div className={labelCls}>Quiz</div>
        <div className="px-4 py-3 space-y-1.5">
          <p className="text-[14px] font-bold text-[#171C35]">{block.question}</p>
          <p className="inline-flex items-center gap-1.5 text-[12px] font-bold text-emerald-700">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12" /></svg>
            Answered correctly
          </p>
        </div>
      </div>
    )
  }

  async function submit() {
    if (selected === null || !onAnswer) return
    setSubmitting(true)
    setWrong(false)
    setExplanation(null)
    try {
      const result = await onAnswer(selected, variant)
      if (!result.correct) {
        setWrong(true)
        setExplanation(result.explanation?.trim() || null)
      }
    } finally {
      setSubmitting(false)
    }
  }

  /** Starts a new attempt: the next pre-authored phrasing when there is one,
   *  otherwise the same question. Either way the options are reshuffled.
   *  Variants are written alongside the lesson rather than generated here, so
   *  the retake is instant and every question has been reviewed by its author. */
  function retake() {
    const nextVariant = hasMore ? variant + 1 : variant
    const nextOptions = (nextVariant === 0 ? block : variants[nextVariant - 1])?.options ?? []
    setVariant(nextVariant)
    setOrder(shuffledOrder(nextOptions.length))
    setSelected(null)
    setWrong(false)
    setExplanation(null)
  }

  return (
    <div className={panelCls}>
      <div className={labelCls}>Quiz{onAnswer ? " — required to continue" : ""}</div>
      <div className="px-4 py-3 space-y-2.5">
        {variant > 0 && (
          <p className="text-[11px] tracking-[0.12em] uppercase font-extrabold text-[#8A90A6]">
            New question · attempt {variant + 1}
          </p>
        )}
        <p className="text-[14px] font-bold text-[#171C35]">{current?.question ?? block.question}</p>
        <div className="space-y-1.5">
          {shown.map(i => (
            <label
              key={`${variant}-${i}`}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-[9px] border text-[14px] transition-colors ${
                onAnswer && !wrong ? "cursor-pointer" : "cursor-default"
              } ${!onAnswer ? "opacity-70" : ""} ${selected === i ? (wrong ? "border-red-300 bg-red-50" : "border-[#6655DF] bg-[#EEECFF]") : "border-[#DFE2ED]"}`}
            >
              <input
                type="radio"
                name={`${block.id}-v${variant}`}
                checked={selected === i}
                onChange={() => onAnswer && !wrong && setSelected(i)}
                disabled={!onAnswer || wrong}
                className="accent-[#6655DF]"
              />
              {options[i]}
            </label>
          ))}
        </div>
        {wrong && (
          <div className="rounded-[10px] border border-red-200 bg-red-50/60 px-3 py-2.5 space-y-1">
            <p className="text-[12.5px] font-bold text-red-600">
              {hasMore ? "Not quite. Read the explanation, then try a new question on this point." : "Not quite. Read the explanation, then try again."}
            </p>
            {explanation && (
              <p className="text-[13px] leading-relaxed text-[#171C35] whitespace-pre-line">{explanation}</p>
            )}
          </div>
        )}
        {onAnswer && (
          <div className="flex flex-wrap items-center gap-2">
            {!wrong ? (
              <button
                type="button"
                onClick={submit}
                disabled={selected === null || submitting}
                className="px-4 py-2 rounded-[9px] text-[14px] font-bold bg-[#6655DF] text-white hover:bg-[#2C2368] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                {submitting ? "Checking…" : "Submit answer"}
              </button>
            ) : (
              <button
                type="button"
                onClick={retake}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[9px] text-[14px] font-bold border border-[#6655DF] text-[#6655DF] hover:bg-[#EEECFF] cursor-pointer transition-colors"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M3 2v6h6"/><path d="M3 13a9 9 0 1 0 3-7.7L3 8"/></svg>
                {hasMore ? "Retake with a new question" : "Try again"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function QuestionSetView({ title, kicker, items }: { title: string; kicker: string; items: string[] }) {
  if (!title && items.length === 0) return null
  return (
    <div className={panelCls}>
      <div className={labelCls}>{kicker}</div>
      <div className="px-4 py-3 space-y-2">
        {title && <p className="text-[14px] font-bold text-[#171C35]">{title}</p>}
        {items.length > 0 && (
          <ol className="space-y-1.5 list-decimal ml-5">
            {items.map((q, i) => <li key={i} className="text-[14px] text-[#171C35]">{q}</li>)}
          </ol>
        )}
      </div>
    </div>
  )
}

/** "Submit within 7 days of finishing the module". The days count from when
 *  the learner finishes the module, not from enrolment, so say so. */
function dueLabel(days: string | undefined): string {
  const n = Number(days)
  if (!days || !Number.isFinite(n) || n <= 0) return ""
  return `Submit within ${n} day${n === 1 ? "" : "s"} of finishing the module`
}

function AssignmentBlockView({
  block, slug, preview, onSubmitted, footer,
}: {
  block: Extract<ContentBlock, { type: "assignment" }>
  /** Present only in the student player; the admin preview renders read-only. */
  slug?: string
  /** Staff "preview as student": show the form and rubric, submit nothing. */
  preview?: boolean
  onSubmitted?: (result: AssignmentSubmitResult) => void
  /** Extra content under the instructions (the final project's "How you finish"). */
  footer?: React.ReactNode
}) {
  const due = dueLabel(block.dueInDays)
  return (
    <div className={panelCls}>
      <div className={labelCls}>{block.isFinalProject ? "Final project" : "Assignment"}{block.points ? ` · ${block.points} pts` : ""}</div>
      <div className="px-4 py-3 space-y-1.5">
        {block.title && <p className="text-[14px] font-bold text-[#171C35]">{block.title}</p>}
        {due && (
          <p className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#6655DF]">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
            {due}
          </p>
        )}
        {block.instructions && (
          <div
            className={`${proseCls} text-[#69708A]`}
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(block.instructions) }}
          />
        )}
        {slug && block.id && (
          <AssignmentSubmitter
            slug={slug}
            blockId={block.id}
            submissionType={block.submissionType ?? "none"}
            points={block.points}
            preview={preview}
            onSubmitted={onSubmitted}
          />
        )}
        {footer}
      </div>
    </div>
  )
}

// ── Entry point ──────────────────────────────────────────────────────────────

/** Renderer for a lesson's `ContentBlock[]` (the same JSON the admin curriculum
 *  editor writes into `Course.curriculum`). Quiz blocks become interactive
 *  when `onQuizAnswer` is provided (the student course player) — otherwise
 *  they render read-only, same as questionnaire/assignment/survey blocks,
 *  whose grading/submissions still aren't tracked. */
export function ContentBlockViewer({
  blocks, quizProgress, onQuizAnswer, programSlug, preview, onAssignmentSubmitted, finalProjectNote,
}: {
  blocks: ContentBlock[]
  /** Quiz content-block ids this student has already answered correctly. */
  quizProgress?: Set<string>
  /** Submits an answer for a quiz block; resolves to whether it was correct. */
  onQuizAnswer?: (blockId: string, selectedIndex: number, variantIndex: number) => Promise<QuizAnswerResult>
  /** Programme slug. Supplied by the student player; when absent, assignment
   *  blocks render read-only (the admin curriculum preview). */
  programSlug?: string
  /** Staff preview of the student player — submissions are disabled. */
  preview?: boolean
  /** The learner's progress after an assignment is handed in. */
  onAssignmentSubmitted?: (result: AssignmentSubmitResult) => void
  /** Shown inside the final-project block ("How you finish"). */
  finalProjectNote?: React.ReactNode
}) {
  if (!Array.isArray(blocks) || blocks.length === 0) return null
  return (
    <div className="space-y-3">
      {blocks.map(block => {
        switch (block.type) {
          case "text":  return <TextBlockView key={block.id} block={block} />
          case "video": return <VideoBlockView key={block.id} block={block} />
          case "image": return <ImageBlockView key={block.id} block={block} />
          case "diagram": return <DiagramBlockView key={block.id} block={block} />
          case "document":
            return block.url ? (
              <FileLinkView key={block.id} href={block.url} title={block.title || "Document"} icon={docIcon} />
            ) : null
          case "pdf":
            return block.url ? (
              <FileLinkView
                key={block.id} href={block.url} title={block.title || block.fileName || "PDF document"}
                sub={block.fileSize || undefined} icon={docIcon}
              />
            ) : null
          case "survey":
            return block.url ? (
              <FileLinkView key={block.id} href={block.url} title={block.title || "Survey"} icon={docIcon} />
            ) : null
          case "quiz":
            return (
              <QuizBlockView
                key={block.id}
                block={block}
                passed={!!block.id && !!quizProgress?.has(block.id)}
                onAnswer={onQuizAnswer && block.id ? (selectedIndex, variantIndex) => onQuizAnswer(block.id!, selectedIndex, variantIndex) : undefined}
              />
            )
          case "questionnaire":
            return <QuestionSetView key={block.id} kicker="Think about" title={block.title} items={block.questions ?? []} />
          case "assignment":
            return (
              <AssignmentBlockView
                key={block.id} block={block} slug={programSlug} preview={preview}
                onSubmitted={onAssignmentSubmitted}
                footer={block.isFinalProject ? finalProjectNote : undefined}
              />
            )
          default:
            return null
        }
      })}
    </div>
  )
}
