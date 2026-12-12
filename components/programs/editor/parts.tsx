"use client"

// Pieces of the programme editor shared by the admin and instructor
// editors: the form's types and defaults, field primitives, the curriculum
// and FAQ editors, and the classification row. Each role keeps its own
// step-by-step modal.

import { createContext, useContext, useState, useEffect } from "react"
import { useFieldArray, Controller, useWatch, useController } from "react-hook-form"
import type { Control, UseFormRegister, FieldErrors } from "react-hook-form"
import { useEditor, EditorContent } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Placeholder from "@tiptap/extension-placeholder"
import ContentBlockEditor from "@/components/forms/ContentBlockEditor"
import FullRichTextEditor from "@/components/ui/RichTextEditor"
import { SearchableSelect } from "@/components/ui/SearchableSelect"
import type { ContentBlock } from "@/components/forms/ContentBlockEditor"
import AiFieldBuilderModal from "@/components/forms/AiFieldBuilderModal"
import { toast } from "sonner"
import { regenerateLesson } from "@/lib/ai-course-client"
import { DEFAULT_PROGRAMME_FACILITATOR } from "@/components/facilitators/types"
import { inputCls } from "@/components/admin/AdminKit"

/** Admin-only authoring aids (AI regenerate, AI FAQ answers, the lesson time
 *  estimate). Off unless a provider turns them on, so the instructor editor
 *  shows exactly what it always has. */
export const AuthoringTools = createContext({ aiTools: false })

export type { CourseLevel } from "@/lib/levels"
export { LEVEL_LABELS, LEVEL_COLORS } from "@/lib/levels"
import type { CourseLevel } from "@/lib/levels"

export type Category = {
  id:        string
  name:      string
  slug:      string
  createdAt: string
  _count:    { courses: number }
}

export type FacilitatorItem = {
  /** Set for directory picks (components/facilitators). */
  facilitatorId?: string
  name:        string
  imageUrl:    string
  title:       string
  bio:         string
  credentials: string
}

// ── Constants ─────────────────────────────────────────────────────────────────

// ── Helpers ───────────────────────────────────────────────────────────────────

export function facilitatorSummary(p: { facilitators?: unknown }): string {
  if (!Array.isArray(p.facilitators) || p.facilitators.length === 0) return ""
  const arr = p.facilitators as Record<string, unknown>[]
  const first = String(arr[0]?.name ?? "")
  if (arr.length === 1) return first
  return `${first} +${arr.length - 1}`
}

// ── Shared UI ─────────────────────────────────────────────────────────────────

export function Field({ label, hint, required, action, children }: { label: string; hint?: string; required?: boolean; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-bold text-[#69708A] uppercase tracking-[0.4px]">
          {label}{required && <span className="text-red-500 ml-0.5">*</span>}
          {hint && <span className="ml-1 text-[10px] font-normal normal-case text-[#8A90A6]">({hint})</span>}
        </label>
        {action}
      </div>
      {children}
    </div>
  )
}

export function AiBuilderTrigger({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1 text-[11px] font-bold text-[#6655DF] hover:text-[#2C2368] uppercase tracking-[0.4px] cursor-pointer"
    >
      <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2z"/></svg>
      AI Builder
    </button>
  )
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex items-center gap-2 cursor-pointer">
      <span className={`relative w-9 h-5 rounded-full transition-colors ${checked ? "bg-[#6655DF]" : "bg-[#D8DAE5]"}`}>
        <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-4" : "translate-x-0"}`} />
      </span>
      <span className="text-[13px] font-medium text-[#171C35]">{label}</span>
    </button>
  )
}

export type LessonFocus = "teach" | "practice" | "assess" | "reflect"

export type Lesson = {
  id:          string
  title:       string
  description: string
  /** Optional rich-text intro shown to learners above the lesson content,
   *  answering "why does this lesson matter". HTML from the same editor as
   *  the short description; absent on lessons authored before it existed. */
  orientation?: string
  blocks:      ContentBlock[]
  /** Planning metadata from the chapter agent. Persisted with the lesson so
   *  "regenerate this lesson" still has the anti-overlap context after a save;
   *  absent on lessons an admin added by hand, which regenerate fine without it. */
  focus?:        LessonFocus
  brief?:        string
  mustCover?:    string[]
  mustNotCover?: string[]
  /** Author's own estimate in minutes. Optional — when blank, the player and
   *  the study scheduler fall back to estimating from the lesson's content.
   *  See lib/lesson-duration.ts. */
  estimatedMinutes?: number | null
}

export type CurriculumItem = {
  id:      string
  title:   string
  desc:    string
  lessons: Lesson[]
}

export type FaqItem = { q: string; a: string }

export type ProgramFormValues = {
  // Step 1 — Basic Info + Programme Info (merged)
  title:       string
  slug:        string
  excerpt:     string
  thumbnail:   string
  pricing:     string
  paymentType: string
  price:       string
  level:       CourseLevel
  categoryId:  string
  tagline:     string
  featured:    boolean
  predefinedAnalytics: boolean

  format:         string
  duration:       string
  /** Editor-only: combined into `duration` (lib/program-duration). */
  durationWeeks:  string
  hoursPerWeek:   string
  startDate:      string
  endDate:        string
  cohortSize:     string
  rating:         string
  reviewCount:    string
  enrolledCount:  string
  countriesCount: string

  // Lookup-table relations (parallel to the legacy fields above)
  programFormatId:  string

  // Step 2 — Objectives
  overview:           string
  outlineIntro:       string
  welcomeNote:        string
  targetAudience:     string[]
  learningObjectives: string[]
  whatIsIncluded:     string[]

  // Step 3 — Curriculum
  curriculum: CurriculumItem[]

  // Chosen on the Facilitators step from the directory (FacilitatorPicker).
  facilitators: FacilitatorItem[]

  // Step 4 — Grading
  gradingEnabled:          boolean
  quizWeight:              string
  projectWeight:           string
  passMark:                string
  componentPassMark:       string
  maxQuizAttempts:         string
  attemptCooldownHours:    string
  maxProjectResubmissions: string

  // Step 5 — FAQs
  faqs: FaqItem[]
}

export const EMPTY_FORM: ProgramFormValues = {
  title: "", slug: "", excerpt: "", thumbnail: "",
  pricing: "free", paymentType: "", price: "0",
  level: "BEGINNER", categoryId: "", tagline: "", featured: false, predefinedAnalytics: false,
  format: "", duration: "", durationWeeks: "", hoursPerWeek: "", startDate: "", endDate: "", cohortSize: "",
  rating: "", reviewCount: "", enrolledCount: "", countriesCount: "",
  programFormatId: "",
  overview: "", outlineIntro: "", welcomeNote: "", targetAudience: [], learningObjectives: [], whatIsIncluded: [],
  // New programmes credit the institute until someone is added.
  curriculum: [], facilitators: [DEFAULT_PROGRAMME_FACILITATOR], faqs: [],
  // Mirrors the column defaults in prisma/schema.prisma.
  gradingEnabled: false,
  quizWeight: "50", projectWeight: "50",
  passMark: "50", componentPassMark: "50",
  maxQuizAttempts: "3", attemptCooldownHours: "24", maxProjectResubmissions: "2",
}

// ── Format rules ──────────────────────────────────────────────────────────────

/** Collapses generated HTML to plain text, keeping paragraph and list breaks
 *  as newlines. For fields rendered as text rather than markup. */
export function htmlToPlainText(html: string): string {
  return html
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

/** Numeric-string validators for the grading step. Empty is allowed — the
 *  save falls back to the column default rather than refusing. */
export function inRange(value: string | undefined, min: number, max: number): boolean {
  if (value === undefined || value.trim() === "") return true
  const n = Number(value)
  return Number.isInteger(n) && n >= min && n <= max
}

export const pct = (value: string | undefined) => inRange(value, 0, 100)

// ── Validation schema ─────────────────────────────────────────────────────────

export function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null
  return <p className="text-[11px] text-red-600 mt-0.5">{msg}</p>
}

// ── Step indicator ────────────────────────────────────────────────────────────

export function StepIndicator({ steps, current, onJump }: { steps: readonly { label: string; desc: string }[]; current: number; onJump?: (n: number) => void }) {
  return (
    <div className="flex items-start px-5 py-3 border-b border-[#DFE2ED] bg-[#FAFAFF] shrink-0 overflow-x-auto">
      {steps.map((s, i) => {
        const n = i + 1
        const done   = n < current
        const active = n === current
        return (
          <div key={i} className="flex items-start">
            {i > 0 && (
              <div className="flex items-center pt-2.75 shrink-0">
                <div className={`h-px w-5 ${done ? "bg-[#6655DF]" : "bg-[#DFE2ED]"}`} />
              </div>
            )}
            <button
              type="button"
              onClick={() => onJump?.(n)}
              className="flex flex-col items-center gap-1 shrink-0 cursor-pointer group px-1"
            >
              <span className={`w-5.5 h-5.5 rounded-full text-[10px] font-bold flex items-center justify-center transition-all ${
                done   ? "bg-[#6655DF] text-white" :
                active ? "bg-[#6655DF] text-white shadow-sm shadow-[#6655DF]/30" :
                         "bg-[#DFE2ED] text-[#8A90A6] group-hover:bg-[#DDD9F4] group-hover:text-[#6655DF]"
              }`}>
                {done
                  ? <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5"><polyline points="20 6 9 17 4 12"/></svg>
                  : n}
              </span>
              <span className={`text-[9px] font-semibold tracking-wide whitespace-nowrap ${
                active ? "text-[#6655DF]" : done ? "text-[#6655DF]/60" : "text-[#8A90A6]"
              }`}>{s.label}</span>
            </button>
          </div>
        )
      })}
    </div>
  )
}

// ── Dynamic list editors ──────────────────────────────────────────────────────

export function StringListEditor({
  items, onChange, placeholder, addLabel = "Add item",
}: {
  items:        string[]
  onChange:     (v: string[]) => void
  placeholder?: string
  addLabel?:    string
}) {
  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div key={i} className="flex gap-2">
          <input
            value={item}
            onChange={e => { const n = [...items]; n[i] = e.target.value; onChange(n) }}
            className={inputCls}
            placeholder={placeholder}
          />
          <button
            type="button"
            onClick={() => onChange(items.filter((_, j) => j !== i))}
            className="w-8 h-9 flex items-center justify-center rounded-[8px] border border-red-200 bg-red-50 text-red-500 hover:bg-red-100 shrink-0 cursor-pointer"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...items, ""])}
        className="flex items-center gap-1.5 text-[12px] font-semibold text-[#6655DF] hover:text-[#2C2368] transition-colors cursor-pointer mt-1"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        {addLabel}
      </button>
    </div>
  )
}

// ── Rich text editor (TipTap) ─────────────────────────────────────────────────

export function RichTextEditor({ value, onChange, placeholder }: {
  value:        string
  onChange:     (v: string) => void
  placeholder?: string
}) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder: placeholder ?? "Start writing…" }),
    ],
    content: value,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      attributes: {
        class: "px-3 py-2.5 min-h-[140px] text-[13px] text-[#171C35] outline-none [&_ul]:list-disc [&_ul]:ml-4 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:ml-4 [&_ol]:space-y-1 [&_p]:leading-relaxed",
      },
    },
  })

  useEffect(() => {
    if (editor && !editor.isFocused && value !== editor.getHTML()) {
      editor.commands.setContent(value || "")
    }
  }, [value, editor])

  function tb(active: boolean, label: React.ReactNode, action: () => void) {
    return (
      <button
        type="button"
        onClick={action}
        className={`w-7 h-7 flex items-center justify-center rounded text-[12px] transition-colors cursor-pointer ${
          active ? "bg-[#6655DF] text-white" : "text-[#69708A] hover:bg-[#DFE2ED]"
        }`}
      >
        {label}
      </button>
    )
  }

  return (
    <div className="border border-[#DFE2ED] rounded-[10px] overflow-hidden focus-within:border-[#6655DF] transition-colors">
      <div className="flex items-center gap-0.5 px-2 py-1.5 border-b border-[#DFE2ED] bg-[#FAFAFF]">
        {tb(!!editor?.isActive("bold"),        <b>B</b>,  () => editor?.chain().focus().toggleBold().run())}
        {tb(!!editor?.isActive("italic"),      <em>I</em>, () => editor?.chain().focus().toggleItalic().run())}
        {tb(!!editor?.isActive("bulletList"),
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4" cy="6" r="1.5" fill="currentColor"/><circle cx="4" cy="12" r="1.5" fill="currentColor"/><circle cx="4" cy="18" r="1.5" fill="currentColor"/></svg>,
          () => editor?.chain().focus().toggleBulletList().run()
        )}
        {tb(!!editor?.isActive("orderedList"),
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="10" y1="6" x2="21" y2="6"/><line x1="10" y1="12" x2="21" y2="12"/><line x1="10" y1="18" x2="21" y2="18"/><path d="M4 6h1v4"/><path d="M4 10h2"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/></svg>,
          () => editor?.chain().focus().toggleOrderedList().run()
        )}
      </div>
      <EditorContent editor={editor} />
    </div>
  )
}

// ── Star rating picker ────────────────────────────────────────────────────────

/** Rewrites one lesson through the same agent that wrote it during the build.
 *
 *  Two-step rather than one-click: this replaces the lesson's content outright,
 *  and by review time the admin may well have edited it by hand. */
export function RegenerateLessonButton({
  courseTitle, chapterTitle, levelLabel, lesson, onRegenerated,
}: {
  courseTitle:  string
  chapterTitle: string
  levelLabel:   string
  lesson: {
    title: string; description?: string; focus?: LessonFocus
    brief?: string; mustCover?: string[]; mustNotCover?: string[]
  }
  onRegenerated: (blocks: ContentBlock[]) => void
}) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  async function run() {
    setBusy(true)
    setConfirming(false)
    try {
      const blocks = await regenerateLesson({
        provider: "anthropic",
        courseTitle, chapterTitle, levelLabel,
        // The glossary only exists during a build. A lesson regenerated after a
        // save loses that shared vocabulary, but keeps its brief and
        // mustCover/mustNotCover, which is what prevents overlap.
        glossary: [],
        lesson,
      })
      onRegenerated(blocks)
      toast.success("Lesson regenerated.")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not regenerate this lesson.")
    } finally {
      setBusy(false)
    }
  }

  if (busy) {
    return <span className="text-[11px] font-bold text-[#8A90A6] uppercase tracking-[0.4px]">Regenerating…</span>
  }

  if (confirming) {
    return (
      <span className="flex items-center gap-2">
        <button type="button" onClick={run}
          className="text-[11px] font-bold text-red-600 hover:text-red-700 uppercase tracking-[0.4px] cursor-pointer">
          Replace
        </button>
        <button type="button" onClick={() => setConfirming(false)}
          className="text-[11px] font-bold text-[#8A90A6] hover:text-[#69708A] uppercase tracking-[0.4px] cursor-pointer">
          Cancel
        </button>
      </span>
    )
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      disabled={!lesson.title.trim()}
      className="flex items-center gap-1 text-[11px] font-bold text-[#6655DF] hover:text-[#2C2368] uppercase tracking-[0.4px] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
    >
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 2v6h-6"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M3 22v-6h6"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/></svg>
      Regenerate
    </button>
  )
}

export function LessonItem({
  control, register, errors, moduleIndex, lessonIndex, onRemove, courseTitle, chapterTitle,
}: {
  control:      Control<ProgramFormValues>
  register:     UseFormRegister<ProgramFormValues>
  errors:       FieldErrors<ProgramFormValues>
  moduleIndex:  number
  lessonIndex:  number
  onRemove:     () => void
  courseTitle:  string
  chapterTitle: string
}) {
  const { aiTools } = useContext(AuthoringTools)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const lessonTitle = useWatch({ control, name: `curriculum.${moduleIndex}.lessons.${lessonIndex}.title` as any }) as string | undefined
  const { field: descriptionField } = useController({
    control,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    name: `curriculum.${moduleIndex}.lessons.${lessonIndex}.description` as any,
  })
  const lessonSummary = descriptionField.value as string | undefined
  const { field: orientationField } = useController({
    control,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    name: `curriculum.${moduleIndex}.lessons.${lessonIndex}.orientation` as any,
  })
  const { field: blocksField } = useController({
    control,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    name: `curriculum.${moduleIndex}.lessons.${lessonIndex}.blocks` as any,
  })
  // Planning metadata from the chapter agent, if this lesson was AI-planned —
  // it's what lets a regenerate stay inside the lesson's original remit.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const plan = useWatch({ control, name: `curriculum.${moduleIndex}.lessons.${lessonIndex}` as any }) as Lesson | undefined
  const level = (useWatch({ control, name: "level" }) as CourseLevel | undefined) ?? "BEGINNER"
  const levelLabel = level.charAt(0) + level.slice(1).toLowerCase()
  const [aiOpen, setAiOpen] = useState(false)
  const [orientationAiOpen, setOrientationAiOpen] = useState(false)

  return (
    <div className="border border-[#DFE2ED] rounded-[10px] bg-white overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-[#F5F6FB] border-b border-[#DFE2ED]">
        <span className="text-[10px] font-bold text-[#69708A] uppercase tracking-wide">Lesson {lessonIndex + 1}</span>
        <button type="button" onClick={onRemove} className="w-5 h-5 flex items-center justify-center rounded-full text-[#8A90A6] hover:bg-red-50 hover:text-red-500 cursor-pointer">
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <div className="px-3 py-3 space-y-3">
        <Field label="Title" required>
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          <input {...register(`curriculum.${moduleIndex}.lessons.${lessonIndex}.title` as any)} className={inputCls} placeholder="e.g. Introduction to Results Frameworks" />
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          <FieldError msg={(errors.curriculum?.[moduleIndex] as any)?.lessons?.[lessonIndex]?.title?.message} />
        </Field>
        {aiTools && (
        <Field label="Estimated minutes" hint="Leave blank to estimate from the lesson's content">
          <input
            type="number" min={1} max={600}
            className={inputCls}
            placeholder="auto"
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            {...register(`curriculum.${moduleIndex}.lessons.${lessonIndex}.estimatedMinutes` as any, {
              setValueAs: (v: string) => (v === "" ? null : Number(v)),
            })}
          />
        </Field>
        )}
        <Field label="Short Description" action={<AiBuilderTrigger onClick={() => setAiOpen(true)} />}>
          <RichTextEditor
            value={(lessonSummary as string) ?? ""}
            onChange={descriptionField.onChange}
            placeholder="Brief description of this lesson…"
          />
        </Field>
        {aiOpen && (
          <AiFieldBuilderModal
            title="AI Builder — Lesson Description"
            kind="lesson-summary"
            context={{ courseTitle, chapterTitle, lessonTitle: lessonTitle || undefined }}
            currentValue={lessonSummary ?? ""}
            onGenerated={html => descriptionField.onChange(html)}
            onClose={() => setAiOpen(false)}
          />
        )}
        <Field
          label="Lesson Orientation"
          hint="Optional. Shown to learners above the lesson content, under “Why this lesson matters”."
          action={<AiBuilderTrigger onClick={() => setOrientationAiOpen(true)} />}
        >
          {/* The shared editor, not this file's cut-down one: orientation is
              prose a learner reads, so it needs headings, links and lists. */}
          <FullRichTextEditor
            value={(orientationField.value as string) ?? ""}
            onChange={orientationField.onChange}
            placeholder="Why this lesson matters, and what it sets up…"
            minHeight={160}
          />
        </Field>
        {orientationAiOpen && (
          <AiFieldBuilderModal
            title="AI Builder — Lesson Orientation"
            kind="lesson-orientation"
            context={{ courseTitle, chapterTitle, lessonTitle: lessonTitle || undefined }}
            currentValue={(orientationField.value as string) ?? ""}
            onGenerated={html => orientationField.onChange(html)}
            onClose={() => setOrientationAiOpen(false)}
          />
        )}
        <Field
          label="Embedded Content"
          action={aiTools && (
            <RegenerateLessonButton
              courseTitle={courseTitle}
              chapterTitle={chapterTitle}
              levelLabel={levelLabel}
              lesson={{
                title:        lessonTitle || "",
                description:  lessonSummary || undefined,
                focus:        plan?.focus,
                brief:        plan?.brief,
                mustCover:    plan?.mustCover,
                mustNotCover: plan?.mustNotCover,
              }}
              onRegenerated={blocks => blocksField.onChange(blocks)}
            />
          )}
        >
          <ContentBlockEditor
            blocks={(blocksField.value as ContentBlock[]) ?? []}
            onChange={blocksField.onChange}
            aiContext={{
              courseTitle,
              chapterTitle,
              lessonTitle:   lessonTitle || undefined,
              lessonSummary: lessonSummary || undefined,
            }}
          />
        </Field>
      </div>
    </div>
  )
}

export function LessonsEditor({
  control, register, errors, moduleIndex,
}: {
  control:     Control<ProgramFormValues>
  register:    UseFormRegister<ProgramFormValues>
  errors:      FieldErrors<ProgramFormValues>
  moduleIndex: number
}) {
  const { fields, append, remove } = useFieldArray({
    control,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    name: `curriculum.${moduleIndex}.lessons` as any,
  })
  const courseTitle  = (useWatch({ control, name: "title" }) as string | undefined) ?? ""
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chapterTitle = (useWatch({ control, name: `curriculum.${moduleIndex}.title` as any }) as string | undefined) ?? ""

  return (
    <div className="space-y-3">
      <p className="text-[11px] font-bold text-[#69708A] uppercase tracking-[0.4px]">Lessons</p>
      {fields.map((field, j) => (
        <LessonItem
          key={field.id}
          control={control}
          register={register}
          errors={errors}
          moduleIndex={moduleIndex}
          lessonIndex={j}
          onRemove={() => remove(j)}
          courseTitle={courseTitle}
          chapterTitle={chapterTitle}
        />
      ))}
      <button
        type="button"
        onClick={() => append({ id: crypto.randomUUID(), title: "", description: "", blocks: [] } as never)}
        className="flex items-center gap-1.5 text-[12px] font-semibold text-[#6655DF] hover:text-[#2C2368] transition-colors cursor-pointer"
      >
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        Add Lesson
      </button>
    </div>
  )
}

// ── Curriculum chapter card ───────────────────────────────────────────────────

export function CurriculumModuleCard({
  control, register, errors, index, onRemove,
}: {
  control:  Control<ProgramFormValues>
  register: UseFormRegister<ProgramFormValues>
  errors:   FieldErrors<ProgramFormValues>
  index:    number
  onRemove: () => void
}) {
  const courseTitle = (useWatch({ control, name: "title" }) as string | undefined) ?? ""
  const moduleTitle = (useWatch({ control, name: `curriculum.${index}.title` }) as string | undefined) ?? ""
  const { field: descField } = useController({
    control,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    name: `curriculum.${index}.desc` as any,
  })
  const [aiOpen, setAiOpen] = useState(false)

  return (
    <div className="border border-[#DFE2ED] rounded-[12px] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 bg-[#FAFAFF] border-b border-[#DFE2ED]">
        <span className="text-[11px] font-bold text-[#6655DF] uppercase tracking-wide">Module {index + 1}</span>
        <button type="button" onClick={onRemove} className="w-6 h-6 flex items-center justify-center rounded-full text-[#8A90A6] hover:bg-red-50 hover:text-red-500 cursor-pointer">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <div className="px-4 py-3 space-y-3">
        <Field label="Title" required>
          <input {...register(`curriculum.${index}.title`)} className={inputCls} placeholder="e.g. Foundations of M&E" />
          <FieldError msg={errors.curriculum?.[index]?.title?.message} />
        </Field>
        <Field label="Description" action={<AiBuilderTrigger onClick={() => setAiOpen(true)} />}>
          <RichTextEditor
            value={(descField.value as string) ?? ""}
            onChange={descField.onChange}
            placeholder="Brief overview of this module…"
          />
        </Field>
        {aiOpen && (
          <AiFieldBuilderModal
            title="AI Builder — Module Description"
            kind="module"
            context={{ courseTitle, chapterTitle: moduleTitle || undefined }}
            currentValue={(descField.value as string) ?? ""}
            onGenerated={html => descField.onChange(html)}
            onClose={() => setAiOpen(false)}
          />
        )}
        <LessonsEditor control={control} register={register} errors={errors} moduleIndex={index} />
      </div>
    </div>
  )
}

// ── Curriculum editor ─────────────────────────────────────────────────────────

export function CurriculumEditor({
  control, register, errors,
}: {
  control:  Control<ProgramFormValues>
  register: UseFormRegister<ProgramFormValues>
  errors:   FieldErrors<ProgramFormValues>
}) {
  const { fields, append, remove } = useFieldArray({ control, name: "curriculum" })
  return (
    <div className="space-y-3">
      {fields.map((field, i) => (
        <CurriculumModuleCard
          key={field.id}
          control={control}
          register={register}
          errors={errors}
          index={i}
          onRemove={() => remove(i)}
        />
      ))}
      <button
        type="button"
        onClick={() => append({ id: crypto.randomUUID(), title: "", desc: "", lessons: [] })}
        className="flex items-center gap-1.5 text-[12px] font-semibold text-[#6655DF] hover:text-[#2C2368] transition-colors cursor-pointer"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        Add Module
      </button>
    </div>
  )
}

// ── Facilitators editor ───────────────────────────────────────────────────────

// ── FAQ editor ────────────────────────────────────────────────────────────────

export function FaqEditor({
  control, register, errors, courseTitle,
}: {
  control:  Control<ProgramFormValues>
  register: UseFormRegister<ProgramFormValues>
  errors:   FieldErrors<ProgramFormValues>
  /** Needed only when AI authoring is on. */
  courseTitle?: string
}) {
  const { aiTools } = useContext(AuthoringTools)
  const { fields, append, remove } = useFieldArray({ control, name: "faqs" })
  /** Which row has its AI modal open, by index. */
  const [aiRow, setAiRow] = useState<number | null>(null)
  const watchedFaqs = useWatch({ control, name: "faqs" }) as FaqItem[] | undefined
  return (
    <div className="space-y-3">
      {fields.map((field, i) => (
        <div key={field.id} className="border border-[#DFE2ED] rounded-[12px] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 bg-[#FAFAFF] border-b border-[#DFE2ED]">
            <span className="text-[11px] font-bold text-[#69708A] uppercase tracking-wide">FAQ {i + 1}</span>
            <button
              type="button"
              onClick={() => remove(i)}
              className="w-6 h-6 flex items-center justify-center rounded-full text-[#8A90A6] hover:bg-red-50 hover:text-red-500 cursor-pointer"
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
          <div className="px-4 py-3 space-y-3">
            <Field label="Question" required>
              <input {...register(`faqs.${i}.q`)} className={inputCls} placeholder="e.g. Do I need prior M&E experience to enrol?" />
              <FieldError msg={errors.faqs?.[i]?.q?.message} />
            </Field>
            <Field label="Answer" action={aiTools ? <AiBuilderTrigger onClick={() => setAiRow(i)} /> : undefined}>
              <textarea {...register(`faqs.${i}.a`)} rows={3} className={inputCls} placeholder="Provide a clear, helpful answer…" />
            </Field>
          </div>
        </div>
      ))}
      {aiRow !== null && (
        <Controller
          control={control}
          name={`faqs.${aiRow}.a`}
          render={({ field }) => (
            <AiFieldBuilderModal
              title="AI Builder — FAQ Answer"
              kind="faq-answer"
              context={{ courseTitle: courseTitle ?? "this programme", question: watchedFaqs?.[aiRow]?.q || undefined }}
              currentValue={(field.value as string) ?? ""}
              // This field stores plain text — both renderers print it as text
              // rather than HTML — so the generated markup is flattened rather
              // than written through and shown as literal tags.
              onGenerated={html => field.onChange(htmlToPlainText(html))}
              onClose={() => setAiRow(null)}
            />
          )}
        />
      )}

      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      {(errors.faqs as any)?.message && (
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        <p className="text-[11px] text-red-600">{(errors.faqs as any).message}</p>
      )}
      <button
        type="button"
        onClick={() => append({ q: "", a: "" })}
        className="flex items-center gap-1.5 text-[12px] font-semibold text-[#6655DF] hover:text-[#2C2368] transition-colors cursor-pointer"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        Add FAQ
      </button>
    </div>
  )
}

export const PRICING_OPTIONS = [
  { value: "free", label: "Free" },
  { value: "paid", label: "Paid" },
]

export const PAYMENT_TYPE_OPTIONS = [
  { value: "one-time",     label: "One-time payment" },
  { value: "subscription", label: "Subscription / Membership" },
  { value: "monthly",      label: "Monthly Payment Plan" },
]

export const LEVEL_OPTIONS = [
  { value: "BEGINNER",     label: "Beginner" },
  { value: "INTERMEDIATE", label: "Intermediate" },
  { value: "ADVANCED",     label: "Advanced" },
]

/** The programme's classification on one row, each a searchable select.
 *  Programme type sets both `programFormatId` (the Formats lookup) and the
 *  `format` name the public page and the date fields key off. */
export function ClassificationRow({ control, setValue, errors, categories, formats, children }: {
  control:    Control<ProgramFormValues>
  setValue:   (name: "format" | "programFormatId", value: string, opts?: { shouldDirty?: boolean; shouldValidate?: boolean }) => void
  errors:     FieldErrors<ProgramFormValues>
  categories: Category[]
  formats:    { id: string; name: string }[]
  /** Rendered after Programme type, sharing its row (the Pricing field). */
  children?:  React.ReactNode
}) {
  const format = useWatch({ control, name: "format" })
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <Field label="Category" required>
        <Controller
          control={control} name="categoryId"
          render={({ field }) => (
            <SearchableSelect
              label="Category" placeholder="— Select —" searchPlaceholder="Search categories"
              emptyMessage="No categories yet — add one in the Categories tab."
              options={categories.map(c => ({ value: c.id, label: c.name }))}
              value={field.value ?? ""} onChange={field.onChange}
              invalid={!!errors.categoryId}
            />
          )}
        />
        <FieldError msg={errors.categoryId?.message} />
      </Field>
      <Field label="Level" required>
        <Controller
          control={control} name="level"
          render={({ field }) => (
            <SearchableSelect
              label="Level" searchPlaceholder="Search levels"
              options={LEVEL_OPTIONS}
              value={field.value ?? ""} onChange={field.onChange}
              invalid={!!errors.level}
            />
          )}
        />
        <FieldError msg={errors.level?.message} />
      </Field>
      <Field label="Programme type">
        <Controller
          control={control} name="programFormatId"
          render={({ field }) => {
            // Older programmes carry only the name; match it to a lookup row.
            const current = field.value || formats.find(f => f.name === format)?.id || ""
            return (
              <SearchableSelect
                label="Programme type" placeholder="— Select —" searchPlaceholder="Search types"
                emptyMessage="No programme types yet."
                options={formats.map(f => ({ value: f.id, label: f.name }))}
                value={current}
                onChange={id => {
                  field.onChange(id)
                  setValue("format", formats.find(f => f.id === id)?.name ?? "", { shouldDirty: true, shouldValidate: true })
                }}
              />
            )
          }}
        />
      </Field>
      {children}
    </div>
  )
}

/** Lesson fields the form doesn't edit (AI planning metadata, the author's
 *  time estimate) but must carry through so saving doesn't drop them. */
export const LESSON_EXTRA_KEYS = ["estimatedMinutes", "focus", "brief", "mustCover", "mustNotCover"] as const

export function pickLessonExtras(l: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const k of LESSON_EXTRA_KEYS) if (l[k] !== undefined && l[k] !== null) out[k] = l[k]
  return out
}
