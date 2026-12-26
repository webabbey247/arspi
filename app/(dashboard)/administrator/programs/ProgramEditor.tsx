"use client"

// The programme editor (create/edit modal, AI course builder). Split out of
// page.tsx so the list loads without it — TipTap, react-hook-form, yup and
// the block editor only download when an editor actually opens.

import { useState, useEffect } from "react"
import { useForm, Controller } from "react-hook-form"
import { yupResolver } from "@hookform/resolvers/yup"
import * as yup from "yup"
import { RubricScopeProvider } from "@/components/rubrics/RubricScope"
import WelcomeNoteEditor from "@/components/forms/WelcomeNoteEditor"
import { SearchableSelect } from "@/components/ui/SearchableSelect"
import type { ContentBlock } from "@/components/forms/ContentBlockEditor"
import { toast } from "sonner"
import { buildCourse, type Progress } from "@/lib/ai-course-client"
import { formatDuration, parseDuration, MAX_DURATION_WEEKS } from "@/lib/program-duration"
import FacilitatorPicker from "@/components/facilitators/FacilitatorPicker"
import { readProgrammeFacilitators } from "@/components/facilitators/types"
import { TickProgress } from "@/components/ui/TickProgress"
import { type Program, type Lookup } from "./program-shared"
import { slugify } from "@/lib/slug"
import { inputCls } from "@/components/admin/AdminKit"
import ImageUploadField from "@/components/ui/ImageUploadField"
import { AuthoringTools, Category, ClassificationRow, CourseLevel, CurriculumEditor, EMPTY_FORM, FaqEditor, FaqItem, Field, FieldError, LessonFocus, PAYMENT_TYPE_OPTIONS, PRICING_OPTIONS, ProgramFormValues, RichTextEditor, StepIndicator, StringListEditor, Toggle, inRange, pct } from "@/components/programs/editor/parts"
import { DEFAULT_ENTRY_REQUIREMENTS } from "@/lib/enrollment-access"




// ── Program modal (multi-step) ────────────────────────────────────────────────

/** Live Online sets its own end date (the last session); for every other
 *  format the end date follows from start date + duration. */
const MANUAL_END_DATE_FORMATS = new Set(["Live Online"])

// ── Step definitions ──────────────────────────────────────────────────────────

export const STEPS = [
  { label: "Basic Info",   desc: "Title, pricing & schedule"    },
  { label: "Objectives",   desc: "Outcomes & target audience"   },
  { label: "Curriculum",   desc: "Program outline"            },
  { label: "Grading",      desc: "Marks, pass marks & attempts" },
  { label: "Facilitators", desc: "Who is credited on the page"  },
  { label: "FAQs",         desc: "Frequently asked questions"   },
]


export const programSchema = yup.object({
  title:       yup.string().min(3, "Title must be at least 3 characters").max(255, "Title is too long").required("Title is required"),
  slug:        yup.string().test("slug-format", "Slug must be lowercase with hyphens only", v => !v || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v)).max(255, "Slug is too long").required("Slug is required"),
  excerpt:     yup.string().min(10, "Excerpt must be at least 10 characters").required("Excerpt / Summary is required"),
  thumbnail:   yup.string().required("Cover image is required"),
  pricing:     yup.string().oneOf(["free", "paid"], "Invalid pricing").required("Pricing is required"),
  paymentType: yup.string().when("pricing", {
    is:   "paid",
    then: s => s.required("Payment type is required for paid programs"),
  }),
  price:       yup.string(),
  level:       yup.string().oneOf(["BEGINNER", "INTERMEDIATE", "ADVANCED"], "Invalid level").required("Level is required"),
  categoryId:  yup.string().required("Category is required"),
  tagline:     yup.string().max(500, "Tagline is too long").required("Tagline is required"),
  featured:    yup.boolean().required(),
  manualReview: yup.boolean().required(),
  predefinedAnalytics: yup.boolean().required(),

  format:      yup.string(),
  duration:    yup.string(),
  durationWeeks: yup.string()
    .required("Enter the duration in weeks")
    .test("weeks", `Whole number of weeks, 1 to ${MAX_DURATION_WEEKS}`, v => {
      const n = Number(v)
      return Number.isInteger(n) && n >= 1 && n <= MAX_DURATION_WEEKS
    }),
  hoursPerWeek: yup.string().max(20, "Keep it short, e.g. 8 to 10"),
  // No date or cohort inputs on this form; those come from the instructor's
  // editor, so they aren't required here.
  startDate:   yup.string(),
  endDate:     yup.string(),
  cohortSize:  yup.string(),
  rating:         yup.string().test("rating-range", "Rating must be between 0 and 5", v => !v || (parseFloat(v) >= 0 && parseFloat(v) <= 5)),
  reviewCount:    yup.string(),
  enrolledCount:  yup.string(),
  countriesCount: yup.string(),

  // Step 2
  overview:           yup.string(),
  entryRequirements:  yup.string().trim().required("Entry requirements are required").max(1000, "Keep the entry requirements under 1,000 characters"),
  outlineIntro:       yup.string().max(5000, "Keep the outline introduction under 5,000 characters"),
  welcomeNote:        yup.string().max(20000, "The welcome note is too long"),
  targetAudience:     yup.array(yup.string().default("")).min(1, "Add at least one target audience entry"),
  learningObjectives: yup.array(yup.string().default("")).min(1, "Add at least one learning objective"),
  whatIsIncluded:     yup.array(yup.string().default("")).min(1, "Add at least one item"),

  // Step 3
  curriculum: yup.array(yup.object({
    id:    yup.string(),
    title: yup.string().required("Module title is required"),
    desc:  yup.string(),
    lessons: yup.array(yup.object({
      id:          yup.string(),
      title:       yup.string().required("Lesson title is required"),
      description: yup.string(),
      orientation: yup.string(),
      blocks:      yup.array(yup.mixed()).default([]),
      estimatedMinutes: yup.number().min(1).max(600).nullable().transform(v => (Number.isNaN(v) ? null : v)),
      focus:        yup.string(),
      brief:        yup.string(),
      mustCover:    yup.array(yup.string()),
      mustNotCover: yup.array(yup.string()),
    })),
  })),

  // Step 4
  // Picked from the directory (validated there); the server re-reads each
  // pick by facilitatorId, so only the name is checked here.
  facilitators: yup.array(yup.object({
    facilitatorId: yup.string(),
    name:        yup.string().required("Full name is required"),
    imageUrl:    yup.string(),
    title:       yup.string(),
    bio:         yup.string(),
    credentials: yup.string(),
  })),

  // Step 4 — Grading
  gradingEnabled: yup.boolean().default(false),
  quizWeight:     yup.string().test("0-100", "Must be between 0 and 100", pct),
  projectWeight:  yup.string()
    .test("0-100", "Must be between 0 and 100", pct)
    // A grade is quizWeight% + projectWeight% of 100, so anything else scores
    // out of the wrong total and the pass mark stops meaning what it says.
    .test("sums-to-100", "Coursework and final project weights must add up to 100", function (value) {
      const quiz = Number(this.parent.quizWeight ?? 0)
      const project = Number(value ?? 0)
      if (Number.isNaN(quiz) || Number.isNaN(project)) return true
      return quiz + project === 100
    }),
  passMark:          yup.string().test("0-100", "Must be between 0 and 100", pct),
  componentPassMark: yup.string().test("0-100", "Must be between 0 and 100", pct),
  maxQuizAttempts:      yup.string().test("range", "Must be between 0 and 20", n => inRange(n, 0, 20)),
  attemptCooldownHours: yup.string().test("range", "Must be between 0 and 168", n => inRange(n, 0, 168)),
  maxProjectResubmissions: yup.string().test("range", "Must be between 0 and 20", n => inRange(n, 0, 20)),

  // Step 5
  faqs: yup.array(yup.object({
    q: yup.string().required("Question is required"),
    a: yup.string(),
  })).min(1, "At least one FAQ is required"),
})

export const STEP_FIELDS: Record<number, (keyof ProgramFormValues)[]> = {
  1: ["title", "slug", "excerpt", "thumbnail", "pricing", "paymentType", "price", "level", "categoryId", "tagline", "featured", "manualReview", "durationWeeks", "hoursPerWeek", "predefinedAnalytics", "rating", "reviewCount", "enrolledCount", "countriesCount", "welcomeNote"],
  2: ["overview", "entryRequirements", "targetAudience", "learningObjectives", "whatIsIncluded"],
  3: ["outlineIntro", "curriculum"],
  4: ["gradingEnabled", "quizWeight", "projectWeight", "passMark", "componentPassMark", "maxQuizAttempts", "attemptCooldownHours", "maxProjectResubmissions"],
  5: ["facilitators"],
  6: ["faqs"],
}

// ── Inline field error ────────────────────────────────────────────────────────

export function StarRating({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const current = parseFloat(value) || 0
  return (
    <div className="flex items-center gap-1.5 py-1">
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(current === n ? "" : String(n))}
          className={`cursor-pointer transition-colors ${n <= current ? "text-amber-400" : "text-[#D8DAE5] hover:text-amber-300"}`}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill={n <= current ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
          </svg>
        </button>
      ))}
      {current > 0 && <span className="text-[12px] text-[#69708A] ml-0.5">{current} / 5</span>}
    </div>
  )
}

// ── Facilitator avatar upload ─────────────────────────────────────────────────

// ── Lessons editor (nested within a chapter) ──────────────────────────────────

/** Writes a whole FAQ set from what the author has already filled in.
 *
 *  Confirms before running, because it replaces the list rather than adding
 *  to it — the same two-step the lesson regenerate uses, for the same reason:
 *  the destructive reading of "regenerate" is the one people do not expect. */
export function RegenerateFaqsButton({
  context, existing, onGenerated,
}: {
  context: {
    title: string; excerpt?: string; overview?: string; level?: string
    format?: string; duration?: string; price?: string
    audience?: string[]; objectives?: string[]
  }
  existing: FaqItem[]
  onGenerated: (faqs: FaqItem[]) => void
}) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  const written = existing.filter(f => f.q.trim())

  async function run() {
    setBusy(true)
    setConfirming(false)
    try {
      const res = await fetch("/api/programs/ai-generate/faqs", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ ...context, existing: written, provider: "anthropic" }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Could not generate FAQs.")
      onGenerated(data.faqs as FaqItem[])
      toast.success(`${(data.faqs as FaqItem[]).length} FAQs generated.`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not generate FAQs.")
    } finally {
      setBusy(false)
    }
  }

  if (busy) {
    return <span className="text-[11px] font-bold text-[#8A90A6] uppercase tracking-[0.4px]">Generating…</span>
  }

  if (confirming) {
    return (
      <span className="flex items-center gap-2">
        <button type="button" onClick={run}
          className="text-[11px] font-bold text-red-600 hover:text-red-700 uppercase tracking-[0.4px] cursor-pointer">
          Replace {written.length}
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
      // Straight to work when there is nothing to lose; confirm first when
      // there is.
      onClick={() => (written.length ? setConfirming(true) : run())}
      disabled={!context.title.trim()}
      title={context.title.trim() ? undefined : "Add a program title first"}
      className="flex items-center gap-1 text-[11px] font-bold text-[#6655DF] hover:text-[#2C2368] uppercase tracking-[0.4px] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
    >
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 2v6h-6"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M3 22v-6h6"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/></svg>
      {written.length ? "Regenerate all" : "Generate with AI"}
    </button>
  )
}

/** Gives every rubric picker inside the editor (assignment blocks) this
 *  programme's scope, so it can offer and create programme-specific rubrics.
 *  A programme that hasn't been saved yet has no id, so no scope. */
export function ProgramModal(props: React.ComponentProps<typeof ProgramModalInner>) {
  return (
    <RubricScopeProvider value={props.program ? { courseId: props.program.id, courseTitle: props.program.title } : null}>
      <AuthoringTools.Provider value={{ aiTools: true }}>
        <ProgramModalInner {...props} />
      </AuthoringTools.Provider>
    </RubricScopeProvider>
  )
}

export function ProgramModalInner({
  program, initialValues, aiGenerated, categories, formats, onSave, onClose,
}: {
  program:        Program | null
  initialValues?: Partial<ProgramFormValues>
  aiGenerated?:   boolean
  categories:     Category[]
  formats:        Lookup[]
  onSave:         (values: ProgramFormValues) => Promise<void>
  onClose:        () => void
}) {
  const [step,        setStep]        = useState(1)
  const [saving,      setSaving]      = useState(false)
  const [serverError, setServerError] = useState("")

  const defaultValues: ProgramFormValues = program ? {
    title:       program.title,
    slug:        program.slug,
    excerpt:     program.excerpt,
    thumbnail:   program.thumbnail   ?? "",
    pricing:     program.pricing     ?? "free",
    paymentType: program.paymentType ?? "",
    price:       String(program.price),
    level:       program.level,
    categoryId:  program.categoryId  ?? "",
    tagline:     program.tagline     ?? "",
    featured:    program.featured,
    manualReview: program.manualReview ?? false,
    predefinedAnalytics: program.predefinedAnalytics ?? false,
    format:         program.format         ?? "",
    duration:       program.duration       ?? "",
    durationWeeks:  parseDuration(program.duration).weeks,
    hoursPerWeek:   parseDuration(program.duration).hoursPerWeek,
    startDate:      program.startDate      ?? "",
    endDate:        program.endDate        ?? "",
    cohortSize:     program.cohortSize     != null ? String(program.cohortSize)     : "",
    rating:         program.rating         != null ? String(program.rating)         : "",
    reviewCount:    program.reviewCount    != null ? String(program.reviewCount)    : "",
    enrolledCount:  program.enrolledCount  != null ? String(program.enrolledCount)  : "",
    countriesCount: program.countriesCount != null ? String(program.countriesCount) : "",
    programFormatId:  program.programFormatId  ?? "",

    gradingEnabled:          program.gradingEnabled ?? false,
    quizWeight:              String(program.quizWeight              ?? 50),
    projectWeight:           String(program.projectWeight           ?? 50),
    passMark:                String(program.passMark                ?? 50),
    componentPassMark:       String(program.componentPassMark       ?? 50),
    maxQuizAttempts:         String(program.maxQuizAttempts         ?? 3),
    attemptCooldownHours:    String(program.attemptCooldownHours    ?? 24),
    maxProjectResubmissions: String(program.maxProjectResubmissions ?? 2),
    overview:           program.overview ?? "",
    entryRequirements:  program.entryRequirements ?? DEFAULT_ENTRY_REQUIREMENTS,
    outlineIntro:       program.outlineIntro ?? "",
    welcomeNote:        program.welcomeNote ?? "",
    targetAudience:     Array.isArray(program.targetAudience)     ? (program.targetAudience as string[])     : [],
    learningObjectives: Array.isArray(program.learningObjectives) ? (program.learningObjectives as string[]) : [],
    whatIsIncluded:     Array.isArray(program.whatIsIncluded)     ? (program.whatIsIncluded as string[])     : [],
    curriculum: Array.isArray(program.curriculum)
      ? (program.curriculum as Record<string, unknown>[]).map(m => ({
          // Backfill a stable id for curriculum authored before lesson-level
          // completion tracking existed — it's written back on next save.
          id:    typeof m.id === "string" && m.id ? m.id : crypto.randomUUID(),
          title: String(m.title ?? ""),
          desc:  String(m.desc  ?? ""),
          lessons: Array.isArray(m.lessons)
            ? (m.lessons as Record<string, unknown>[]).map(l => ({
                id:          typeof l.id === "string" && l.id ? l.id : crypto.randomUUID(),
                title:       String(l.title       ?? ""),
                description: String(l.description ?? ""),
                blocks:      Array.isArray(l.blocks) ? l.blocks as ContentBlock[] : [],
                estimatedMinutes: typeof l.estimatedMinutes === "number" ? l.estimatedMinutes : null,
                // Planning metadata, present only on AI-planned lessons —
                // read back so regeneration still works after a reload.
                focus:        typeof l.focus === "string" ? l.focus as LessonFocus : undefined,
                brief:        typeof l.brief === "string" ? l.brief : undefined,
                orientation:  typeof l.orientation === "string" ? l.orientation : undefined,
                mustCover:    Array.isArray(l.mustCover)    ? l.mustCover    as string[] : undefined,
                mustNotCover: Array.isArray(l.mustNotCover) ? l.mustNotCover as string[] : undefined,
              }))
            : [],
        }))
      : [],
    facilitators: readProgrammeFacilitators(program.facilitators),
    faqs: Array.isArray(program.faqs) ? (program.faqs as FaqItem[]) : [],
  } : { ...EMPTY_FORM, ...initialValues }

  const {
    register,
    control,
    handleSubmit,
    trigger,
    setValue,
    watch,
    formState: { errors },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } = useForm<ProgramFormValues>({ resolver: yupResolver(programSchema) as any, defaultValues })

  // Auto-generate slug from title when creating
  const watchedTitle = watch("title")
  useEffect(() => {
    if (!program) {
      setValue("slug", slugify(watchedTitle ?? ""), { shouldValidate: false, shouldDirty: false })
    }
  }, [watchedTitle, program, setValue])

  const endDateIsManual = MANUAL_END_DATE_FORMATS.has(watch("format"))

  // Predefined-analytics watcher — gates Metrics + Social Proof inputs
  const watchedPredefinedAnalytics = watch("predefinedAnalytics")

  // Pricing watcher — clear price/paymentType when free
  const watchedPricing = watch("pricing")
  useEffect(() => {
    if (watchedPricing === "free") {
      setValue("price", "0", { shouldValidate: false, shouldDirty: false })
      setValue("paymentType", "", { shouldValidate: false, shouldDirty: false })
    }
  }, [watchedPricing, setValue])

  // Auto-compute end date from start date + duration (not for Live Online)
  const watchedStartDate = watch("startDate")
  const watchedWeeks     = watch("durationWeeks")
  const watchedHours     = watch("hoursPerWeek")
  const watchedDurationText = formatDuration(watchedWeeks, watchedHours)

  // Keep the stored text in step with the two inputs. Untouched, it stays
  // exactly as saved (so e.g. "2 months" isn't rewritten just by opening it).
  const [initialDuration] = useState(() => ({
    text: defaultValues.duration, weeks: defaultValues.durationWeeks, hours: defaultValues.hoursPerWeek,
  }))
  useEffect(() => {
    const untouched = (watchedWeeks ?? "") === initialDuration.weeks && (watchedHours ?? "") === initialDuration.hours
    const next = untouched && initialDuration.text ? initialDuration.text : formatDuration(watchedWeeks, watchedHours)
    setValue("duration", next, { shouldValidate: false, shouldDirty: !untouched })
  }, [watchedWeeks, watchedHours, initialDuration, setValue])

  useEffect(() => {
    if (endDateIsManual) return
    const weeks = parseInt(watchedWeeks ?? "") || 0
    if (watchedStartDate && weeks > 0) {
      const d = new Date(watchedStartDate)
      d.setDate(d.getDate() + weeks * 7)
      setValue("endDate", d.toISOString().split("T")[0], { shouldValidate: false, shouldDirty: false })
    }
  }, [watchedStartDate, watchedWeeks, endDateIsManual, setValue])

  async function handleNext() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const valid = await trigger(STEP_FIELDS[step] as any)
    if (valid) {
      setServerError("")
      setStep(s => Math.min(s + 1, STEPS.length))
    }
  }

  function handleBack() {
    setServerError("")
    setStep(s => Math.max(s - 1, 1))
  }

  async function onSubmit(values: ProgramFormValues) {
    setSaving(true)
    setServerError("")
    try { await onSave(values) }
    catch (e) { setServerError(e instanceof Error ? e.message : "Something went wrong.") }
    finally { setSaving(false) }
  }

  const isLast = step === STEPS.length

  return (
    <div className="fixed inset-0 z-100 flex items-start justify-end bg-[#171C35]/40">
      <div className="bg-white h-full w-full max-w-6xl shadow-2xl flex flex-col overflow-hidden">

        {/* Header */}
        <div className="bg-[linear-gradient(135deg,#241C61,#6756DF)] px-6 py-5 shrink-0 relative">
          <button type="button" onClick={onClose} className="absolute top-4 right-4 w-7 h-7 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/20 text-white uppercase tracking-wider">
              {program ? "Edit Program" : "New Program"}
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-white/70 uppercase tracking-wider">
              {STEPS[step - 1].label}
            </span>
            {aiGenerated && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-400/90 text-[#4A2E00] uppercase tracking-wider">
                <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2z"/></svg>
                AI Draft
              </span>
            )}
          </div>
          <h2 className="text-[18px] font-extrabold text-white leading-tight">
            {program ? program.title : "Create Program"}
          </h2>
          <p className="text-[12px] text-white/80 mt-1">
            {aiGenerated ? "AI-generated. Review every field, then upload a cover image and save." : STEPS[step - 1].desc}
          </p>
        </div>

        {/* Step indicator */}
        <StepIndicator
          steps={STEPS}
          current={step}
          onJump={program ? n => { setServerError(""); setStep(n) } : undefined}
        />

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {serverError && (
            <p className="text-[12px] text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{serverError}</p>
          )}

          {/* Step 1 — Basic Info */}
          {step === 1 && <>
            <Field label="Cover Image" required>
              <Controller
                name="thumbnail"
                control={control}
                render={({ field }) => <ImageUploadField value={field.value} onChange={field.onChange} label="thumbnail" />}
              />
              <FieldError msg={errors.thumbnail?.message} />
            </Field>
            <Field label="Title" required>
              <input autoFocus {...register("title")} className={inputCls} placeholder="e.g. Policy Leadership Program" />
              <FieldError msg={errors.title?.message} />
            </Field>
            <Field label="Slug" required hint="auto-generated from title, read only">
              <input
                {...register("slug")}
                readOnly
                className={`${inputCls} bg-[#FAFAFF] text-[#69708A] cursor-default`}
              />
              <FieldError msg={errors.slug?.message} />
            </Field>
            <Field label="Tagline" required hint="Subtitle shown beneath the title">
              <input {...register("tagline")} className={inputCls} placeholder="e.g. Master results-based frameworks and evaluation methods" />
              <FieldError msg={errors.tagline?.message} />
            </Field>
            <Field label="Excerpt / Summary" required hint="Short note shown on listing cards">
              <textarea {...register("excerpt")} rows={3} className={inputCls} placeholder="A concise summary of this program…" />
              <FieldError msg={errors.excerpt?.message} />
            </Field>
            <Field label="Welcome note" hint="Optional. Shown to enrolled learners at the top of their course home.">
              <Controller
                name="welcomeNote"
                control={control}
                render={({ field }) => <WelcomeNoteEditor value={field.value ?? ""} onChange={field.onChange} />}
              />
              <FieldError msg={errors.welcomeNote?.message} />
            </Field>
            {/* Category · Level / Programme type · Pricing */}
            <ClassificationRow control={control} setValue={setValue} errors={errors} categories={categories} formats={formats}>
              <Field label="Pricing" required>
                <Controller
                  control={control} name="pricing"
                  render={({ field }) => (
                    <SearchableSelect
                      label="Pricing" searchPlaceholder="Search pricing"
                      options={PRICING_OPTIONS}
                      value={field.value ?? ""} onChange={field.onChange}
                      invalid={!!errors.pricing}
                    />
                  )}
                />
                <FieldError msg={errors.pricing?.message} />
              </Field>
            </ClassificationRow>

            {/* Payment type · Price — only for paid programmes */}
            {watchedPricing === "paid" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Payment Type" required>
                  <Controller
                    control={control} name="paymentType"
                    render={({ field }) => (
                      <SearchableSelect
                        label="Payment type" placeholder="Select" searchPlaceholder="Search payment types"
                        options={PAYMENT_TYPE_OPTIONS}
                        value={field.value ?? ""} onChange={field.onChange}
                        invalid={!!errors.paymentType}
                      />
                    )}
                  />
                  <FieldError msg={errors.paymentType?.message} />
                </Field>
                <Field label="Price (USD)" required>
                  <input type="number" min="0" step="0.01" {...register("price")} className={inputCls} placeholder="e.g. 499" />
                  <FieldError msg={errors.price?.message} />
                </Field>
              </div>
            )}

            {/* Duration — stored as display text ("7 weeks (8 to 10 hours per week)") */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Duration (weeks)" required hint="How long the program runs">
                <input type="number" min={1} max={MAX_DURATION_WEEKS} step={1} inputMode="numeric" {...register("durationWeeks")} className={inputCls} placeholder="e.g. 7" />
                <FieldError msg={errors.durationWeeks?.message} />
              </Field>
              <Field label="Study time per week" hint="optional: hours, e.g. 8 to 10">
                <input {...register("hoursPerWeek")} className={inputCls} placeholder="e.g. 8 to 10" />
                <FieldError msg={errors.hoursPerWeek?.message} />
              </Field>
            </div>
            {watchedDurationText && (
              <p className="text-[12px] text-[#69708A] -mt-1">
                Shown on the program page as <span className="font-bold text-[#171C35]">{watchedDurationText}</span>
              </p>
            )}

            <div className="flex items-center gap-6 pt-1 flex-wrap">
              <Controller
                name="featured"
                control={control}
                render={({ field }) => <Toggle label="Featured" checked={!!field.value} onChange={field.onChange} />}
              />
              <Controller
                name="predefinedAnalytics"
                control={control}
                render={({ field }) => <Toggle label="Predefined Analytics" checked={!!field.value} onChange={field.onChange} />}
              />
              <Controller
                name="manualReview"
                control={control}
                render={({ field }) => <Toggle label="Review each enrollment" checked={!!field.value} onChange={field.onChange} />}
              />
            </div>
            <p className="text-[12px] text-[#69708A] -mt-2">
              With enrollment review on, the course stays closed until an administrator approves each enrollment under Enrollments. Off approves automatically.
            </p>

            {watchedPredefinedAnalytics && <>
              {/* Metrics (admin-only) */}
              <div className="border-t border-[#DFE2ED] pt-4">
                <p className="text-[11px] font-bold text-[#69708A] uppercase tracking-[0.4px] mb-3">Metrics</p>
                <div className="grid grid-cols-3 gap-3">
                  <Field label="Reviews">
                    <input type="number" min="0" {...register("reviewCount")} className={inputCls} placeholder="e.g. 312" />
                  </Field>
                  <Field label="Enrolled">
                    <input type="number" min="0" {...register("enrolledCount")} className={inputCls} placeholder="e.g. 2100" />
                  </Field>
                  <Field label="Countries">
                    <input type="number" min="0" {...register("countriesCount")} className={inputCls} placeholder="e.g. 120" />
                  </Field>
                </div>
              </div>

              {/* Social Proof (admin-only) */}
              <div className="border-t border-[#DFE2ED] pt-4">
                <p className="text-[11px] font-bold text-[#69708A] uppercase tracking-[0.4px] mb-3">Social Proof</p>
                <Field label="Rating">
                  <Controller
                    name="rating"
                    control={control}
                    render={({ field }) => <StarRating value={field.value ?? ""} onChange={field.onChange} />}
                  />
                  <FieldError msg={errors.rating?.message} />
                </Field>
              </div>
            </>}
          </>}

          {/* Step 2 — Objectives */}
          {step === 2 && <>
            <Field label="Overview">
              <Controller
                name="overview"
                control={control}
                render={({ field }) => (
                  <RichTextEditor
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    placeholder="A short overview of what this program is about…"
                  />
                )}
              />
            </Field>
            <Field label="Entry requirements" required hint="Shown beside the price and on the enrollment page. Learners confirm they meet them before paying.">
              <textarea {...register("entryRequirements")} rows={3} className={inputCls} />
              <FieldError msg={errors.entryRequirements?.message} />
            </Field>
            <Field label="Learning Objectives" required>
              <Controller
                name="learningObjectives"
                control={control}
                render={({ field }) => (
                  <StringListEditor
                    items={field.value ?? []}
                    onChange={field.onChange}
                    placeholder="e.g. Design results-based M&E frameworks aligned to program logics"
                    addLabel="Add objective"
                  />
                )}
              />
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              <FieldError msg={(errors.learningObjectives as any)?.message} />
            </Field>
            <Field label="Target Audience" required>
              <Controller
                name="targetAudience"
                control={control}
                render={({ field }) => (
                  <StringListEditor
                    items={field.value ?? []}
                    onChange={field.onChange}
                    placeholder="e.g. Mid-career development practitioners"
                    addLabel="Add audience"
                  />
                )}
              />
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              <FieldError msg={(errors.targetAudience as any)?.message} />
            </Field>
            <Field label="Highlights" required>
              <Controller
                name="whatIsIncluded"
                control={control}
                render={({ field }) => (
                  <StringListEditor
                    items={field.value ?? []}
                    onChange={field.onChange}
                    placeholder="e.g. 8 live virtual sessions (recorded)"
                    addLabel="Add item"
                  />
                )}
              />
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              <FieldError msg={(errors.whatIsIncluded as any)?.message} />
            </Field>
          </>}

          {/* Step 3 — Curriculum */}
          {step === 3 && <>
            <p className="text-[13px] text-[#69708A] leading-relaxed">
              Build the program outline. Each module appears as an accordion on the public page.
            </p>
            <Field label="Outline introduction" hint="Shown under “Program Outline” on the public page. Leave empty to use a default sentence based on the number of modules.">
              <textarea
                {...register("outlineIntro")}
                rows={3}
                className={inputCls}
                placeholder="e.g. The program runs over 7 modules. Each combines short videos, worked examples and a practical assignment…"
              />
              <FieldError msg={errors.outlineIntro?.message} />
            </Field>
            <CurriculumEditor control={control} register={register} errors={errors} />
          </>}

          {/* Step 4 — Grading */}
          {step === 4 && <>
            <p className="text-[13px] text-[#69708A] leading-relaxed">
              How this program is marked. Leave grading off for a program that is read-only or
              certificate-on-completion; the settings below then have no effect.
            </p>

            <label className="flex items-start gap-3 rounded-[10px] border border-[#DFE2ED] bg-[#FAFAFF] px-3.5 py-3 cursor-pointer">
              <input
                type="checkbox"
                {...register("gradingEnabled")}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#6655DF] cursor-pointer"
              />
              <span className="min-w-0">
                <span className="block text-[13px] font-bold text-[#171C35]">Grade this program</span>
                <span className="block text-[12px] text-[#69708A] mt-0.5">
                  Computes an overall mark from coursework and the final project, and decides who passes.
                </span>
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Coursework weight (%)" hint="Chapter quizzes plus module assignments (when they count, see the Assessments tab)">
                <input type="number" min={0} max={100} {...register("quizWeight")} className={inputCls} />
                <FieldError msg={errors.quizWeight?.message} />
              </Field>
              <Field label="Final project weight (%)" hint="Must add up to 100 with the coursework weight">
                <input type="number" min={0} max={100} {...register("projectWeight")} className={inputCls} />
                <FieldError msg={errors.projectWeight?.message} />
              </Field>
              <Field label="Pass mark" hint="Overall marks needed to pass, out of 100">
                <input type="number" min={0} max={100} {...register("passMark")} className={inputCls} />
                <FieldError msg={errors.passMark?.message} />
              </Field>
              <Field label="Component pass mark (%)" hint="Minimum needed within each component on its own">
                <input type="number" min={0} max={100} {...register("componentPassMark")} className={inputCls} />
                <FieldError msg={errors.componentPassMark?.message} />
              </Field>
              <Field label="Quiz attempts" hint="0 for unlimited">
                <input type="number" min={0} max={20} {...register("maxQuizAttempts")} className={inputCls} />
                <FieldError msg={errors.maxQuizAttempts?.message} />
              </Field>
              <Field label="Cooldown between attempts (hours)" hint="0 for no waiting period">
                <input type="number" min={0} max={168} {...register("attemptCooldownHours")} className={inputCls} />
                <FieldError msg={errors.attemptCooldownHours?.message} />
              </Field>
              <Field label="Project resubmissions" hint="0 means one submission only">
                <input type="number" min={0} max={20} {...register("maxProjectResubmissions")} className={inputCls} />
                <FieldError msg={errors.maxProjectResubmissions?.message} />
              </Field>
            </div>

          </>}

          {/* Step 5 — Facilitators */}
          {step === 5 && (
            <Controller
              name="facilitators"
              control={control}
              render={({ field }) => (
                <FacilitatorPicker value={field.value ?? []} onChange={field.onChange} />
              )}
            />
          )}

          {/* Step 6 — FAQs */}
          {step === 6 && <>
            <div className="flex items-start justify-between gap-4">
              <p className="text-[13px] text-[#69708A] leading-relaxed">
                Add frequently asked questions shown in an accordion on the program page. At least one FAQ is required.
              </p>
              <span className="shrink-0 pt-0.5">
                <RegenerateFaqsButton
                  context={{
                    title:    watchedTitle ?? "",
                    excerpt:  watch("excerpt"),
                    overview: watch("overview"),
                    level:    watch("level"),
                    format:   watch("format"),
                    duration: watch("duration"),
                    price:    watch("pricing") === "free" ? "Free" : watch("price"),
                    audience:   (watch("targetAudience") ?? []).filter(Boolean),
                    objectives: (watch("learningObjectives") ?? []).filter(Boolean),
                  }}
                  existing={watch("faqs") ?? []}
                  onGenerated={faqs => setValue("faqs", faqs, { shouldValidate: true, shouldDirty: true })}
                />
              </span>
            </div>
            <FaqEditor control={control} register={register} errors={errors} courseTitle={watchedTitle || "this program"} />
          </>}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-[#DFE2ED] bg-[#FAFAFF] shrink-0">
          <span className="text-[12px] text-[#8A90A6] font-medium">
            Step <span className="text-[#171C35] font-bold">{step}</span> of {STEPS.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={step === 1 ? onClose : handleBack}
              className="px-4 py-2 rounded-[10px] text-[13px] font-semibold border border-[#DFE2ED] text-[#69708A] hover:bg-[#F5F6FB] cursor-pointer"
            >
              {step === 1 ? "Cancel" : "Back"}
            </button>
            {isLast ? (
              <button
                type="button"
                onClick={handleSubmit(onSubmit)}
                disabled={saving}
                className="px-5 py-2 rounded-[10px] text-[13px] font-semibold bg-[#6655DF] text-white hover:bg-[#2C2368] disabled:opacity-50 cursor-pointer"
              >
                {saving ? "Saving…" : program ? "Save Changes" : aiGenerated ? "Save as Draft" : "Create Program"}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                className="flex items-center gap-1.5 px-5 py-2 rounded-[10px] text-[13px] font-semibold bg-[#6655DF] text-white hover:bg-[#2C2368] cursor-pointer"
              >
                Next
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── AI Course Builder modal ───────────────────────────────────────────────────

export function AiCourseBuilderModal({
  categories, onGenerated, onClose,
}: {
  categories:  Category[]
  onGenerated: (draft: Partial<ProgramFormValues>) => void
  onClose:     () => void
}) {
  const [topic, setTopic]           = useState("")
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "")
  const [level, setLevel]           = useState<CourseLevel>("BEGINNER")
  const [notes, setNotes]           = useState("")
  const [aiWeeks, setAiWeeks]       = useState("")
  const parsedAiWeeks = Number(aiWeeks)
  /** Blank lets the AI choose; otherwise the outline is sized to fit. */
  const aiWeeksNumber = Number.isInteger(parsedAiWeeks) && parsedAiWeeks >= 1 && parsedAiWeeks <= MAX_DURATION_WEEKS ? parsedAiWeeks : undefined
  const [provider, setProvider]     = useState<"anthropic" | "openai">("anthropic")
  const [withCover, setWithCover]   = useState(true)
  const [withHandouts, setWithHandouts] = useState(true)
  const [loading, setLoading]       = useState(false)
  const [error, setError]           = useState("")
  const [progress, setProgress]     = useState<Progress | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!topic.trim() || !categoryId) return
    setLoading(true)
    setError("")
    setProgress(null)
    try {
      const { outline, chapters, thumbnail } = await buildCourse(
        {
          topic: topic.trim(), categoryId, level,
          notes: notes.trim() || undefined, provider,
          durationWeeks: aiWeeksNumber,
          withCoverImage: withCover,
          withHandouts:   withHandouts,
        },
        setProgress,
      )

      onGenerated({
        title:              outline.title,
        excerpt:            outline.excerpt,
        tagline:            outline.tagline,
        overview:           outline.overview,
        learningObjectives: outline.learningObjectives,
        targetAudience:     outline.targetAudience,
        whatIsIncluded:     outline.whatIsIncluded,
        faqs:               outline.faqs,
        categoryId:         outline.categoryId,
        level:              outline.level as CourseLevel,
        durationWeeks:      String(outline.durationWeeks),
        hoursPerWeek:       outline.hoursPerWeek ?? "",
        duration:           formatDuration(outline.durationWeeks, outline.hoursPerWeek),
        // Satisfies the form's required cover image when one was generated;
        // the admin can still replace it in review.
        ...(thumbnail ? { thumbnail } : {}),
        curriculum: chapters.map(chapter => ({
          id:    chapter.id,
          title: chapter.title,
          desc:  chapter.desc,
          lessons: chapter.lessons.map(lesson => ({
            id:           lesson.id,
            title:        lesson.title,
            description:  lesson.description,
            blocks:       lesson.blocks ?? [],
            // The generator doesn't estimate runtimes, so leave it unset and
            // let lib/lesson-duration.ts derive one from the content.
            estimatedMinutes: null,
            focus:        lesson.focus,
            brief:        lesson.brief,
            mustCover:    lesson.mustCover,
            mustNotCover: lesson.mustNotCover,
          })),
        })),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.")
    } finally {
      setLoading(false)
      setProgress(null)
    }
  }

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-[#171C35]/40">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
        <div className="bg-[linear-gradient(135deg,#241C61,#6756DF)] p-5 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-1.5 text-white font-extrabold text-[16px]">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2z"/></svg>
              AI Program Builder
            </div>
            <p className="text-[12px] text-white/80 mt-0.5">Generate a draft using our program structure. You review before publishing.</p>
          </div>
          <button type="button" onClick={onClose} className="text-white/70 hover:text-white shrink-0 bg-white/10 hover:bg-white/20 rounded-full w-8 h-8 flex items-center justify-center transition-colors cursor-pointer">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="px-5 py-5 space-y-4">
          {error && <p className="text-[12px] text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}

          {loading ? (
            <div className="py-6 flex flex-col items-center text-center gap-3">
              <div className="w-8 h-8 border-2 border-[#6655DF]/25 border-t-[#6655DF] rounded-full animate-spin" />
              <p className="text-[13px] font-medium text-[#171C35] min-h-[18px]">{progress?.message ?? "Starting…"}</p>
              {/* Ticks rather than a smooth fill: the work really is discrete
                  — one tick per lesson written — so a continuous bar would
                  imply progress between lessons that doesn't exist. */}
              {progress?.total ? (
                <TickProgress
                  value={((progress.done ?? 0) / progress.total) * 100}
                  ticks={Math.min(progress.total, 36)}
                  label={`${progress.done ?? 0} of ${progress.total} lessons written`}
                  className="w-full max-w-[260px]"
                />
              ) : null}
            </div>
          ) : (
            <>
              <Field label="AI Model">
                <div className="grid grid-cols-2 gap-2">
                  {([
                    ["anthropic", "Anthropic Claude"],
                    ["openai",    "GPT-4.1 mini"],
                  ] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setProvider(value)}
                      className={`px-3 py-2 rounded-[10px] text-[13px] font-semibold border cursor-pointer transition-colors ${
                        provider === value
                          ? "bg-[#6655DF] border-[#6655DF] text-white"
                          : "bg-white border-[#DFE2ED] text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Course Topic" required hint="what should this program teach?">
                <textarea
                  autoFocus
                  value={topic}
                  onChange={e => setTopic(e.target.value)}
                  rows={3}
                  className={inputCls}
                  placeholder="e.g. Monitoring and Evaluation (M&E) fundamentals for public sector analysts"
                  required
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Category" required>
                  <select value={categoryId} onChange={e => setCategoryId(e.target.value)} className={inputCls} required>
                    {categories.length === 0 && <option value="">No categories</option>}
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </Field>
                <Field label="Level">
                  <select value={level} onChange={e => setLevel(e.target.value as CourseLevel)} className={inputCls}>
                    <option value="BEGINNER">Beginner</option>
                    <option value="INTERMEDIATE">Intermediate</option>
                    <option value="ADVANCED">Advanced</option>
                  </select>
                </Field>
              </div>
              <Field label="Duration (weeks)" hint="optional, leave blank and the AI suggests one">
                <input
                  type="number" min={1} max={MAX_DURATION_WEEKS} step={1} inputMode="numeric"
                  value={aiWeeks}
                  onChange={e => setAiWeeks(e.target.value)}
                  className={inputCls}
                  placeholder="e.g. 7"
                />
              </Field>
              <Field label="Notes" hint="optional">
                <textarea
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  rows={2}
                  className={inputCls}
                  placeholder="e.g. focus on results-based frameworks, keep it self-paced"
                />
              </Field>
              <div className="flex items-start justify-between gap-3 pt-1">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold text-[#171C35]">Generate a cover image</p>
                  <p className="text-[11.5px] text-[#8A90A6] mt-0.5">
                    A cover is required before the program can be saved. You can replace it in review.
                  </p>
                </div>
                <Toggle label="" checked={withCover} onChange={setWithCover} />
              </div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold text-[#171C35]">Build chapter handouts</p>
                  <p className="text-[11.5px] text-[#8A90A6] mt-0.5">
                    Renders each chapter&apos;s lesson text to a downloadable PDF resource.
                  </p>
                </div>
                <Toggle label="" checked={withHandouts} onChange={setWithHandouts} />
              </div>
            </>
          )}

          <div className="flex gap-2 justify-end pt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-[10px] text-[13px] font-semibold border border-[#DFE2ED] text-[#69708A] hover:bg-[#F5F6FB] cursor-pointer">Cancel</button>
            <button type="submit" disabled={loading || !topic.trim() || !categoryId} className="flex items-center gap-1.5 px-5 py-2 rounded-[10px] text-[13px] font-semibold bg-[#6655DF] text-white hover:bg-[#2C2368] disabled:opacity-50 cursor-pointer">
              {loading ? "Generating…" : "Generate Draft"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── Category · Level · Programme type ────────────────────────────────────────
