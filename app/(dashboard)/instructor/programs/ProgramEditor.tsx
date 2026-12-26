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
import { formatDuration, parseDuration, MAX_DURATION_WEEKS } from "@/lib/program-duration"
import FacilitatorPicker from "@/components/facilitators/FacilitatorPicker"
import { readProgrammeFacilitators } from "@/components/facilitators/types"
import { type Program } from "./program-shared"
import { slugify } from "@/lib/slug"
import { inputCls } from "@/components/admin/AdminKit"
import ImageUploadField from "@/components/ui/ImageUploadField"
import { Category, ClassificationRow, CurriculumEditor, EMPTY_FORM, FaqEditor, FaqItem, Field, FieldError, PAYMENT_TYPE_OPTIONS, PRICING_OPTIONS, ProgramFormValues, RichTextEditor, StepIndicator, StringListEditor, Toggle, pickLessonExtras } from "@/components/programs/editor/parts"
import { DEFAULT_ENTRY_REQUIREMENTS } from "@/lib/enrollment-access"


// ── Program modal (multi-step) ────────────────────────────────────────────────

export type FormatCfg = {
  durationLabel: string
  durationHint:  string
  showDates:     boolean
  showCohortSize: boolean
  endEditable:   boolean
  endHint:       string
  facilitatorRequired: boolean
}

export const FORMAT_CONFIGS: Record<string, FormatCfg> = {
  "Self-Paced": {
    durationLabel: "Est. Completion",
    durationHint:  "hours or weeks",
    showDates:      false,
    showCohortSize: false,
    endEditable:    false,
    endHint:        "",
    facilitatorRequired: false,
  },
  "Cohort Based": {
    durationLabel: "Duration",
    durationHint:  "Weeks",
    showDates:      true,
    showCohortSize: true,
    endEditable:    false,
    endHint:        "Auto-calculated from start date + duration",
    facilitatorRequired: true,
  },
  "Live Online": {
    durationLabel: "Session Duration",
    durationHint:  "hrs / session",
    showDates:      true,
    showCohortSize: false,
    endEditable:    true,
    endHint:        "Date of last session",
    facilitatorRequired: true,
  },
  "Blended": {
    durationLabel: "Program Length",
    durationHint:  "Weeks",
    showDates:      true,
    showCohortSize: false,
    endEditable:    false,
    endHint:        "Auto-calculated from start date + duration",
    facilitatorRequired: true,
  },
}

// The Formats lookup names "Hybrid" and "In Person"; both run on dates like a
// blended cohort does.
FORMAT_CONFIGS["Hybrid"]    = FORMAT_CONFIGS["Blended"]
FORMAT_CONFIGS["In Person"] = FORMAT_CONFIGS["Blended"]

export const DEFAULT_FORMAT_CFG: FormatCfg = {
  durationLabel: "Duration",
  durationHint:  "Weeks",
  showDates:      false,
  showCohortSize: false,
  endEditable:    false,
  endHint:        "",
  facilitatorRequired: false,
}

// ── Step definitions ──────────────────────────────────────────────────────────

export const STEPS = [
  { label: "Basic Info",   desc: "Title, pricing & schedule"    },
  { label: "Objectives",   desc: "Outcomes & target audience"   },
  { label: "Curriculum",   desc: "Program outline"            },
  { label: "Facilitators", desc: "Program facilitators"       },
  { label: "FAQs",         desc: "Frequently asked questions"   },
]

// ── Validation schema ─────────────────────────────────────────────────────────

export const programSchema = yup.object({
  title:       yup.string().min(3, "Title must be at least 3 characters").max(255, "Title is too long").required("Title is required"),
  slug:        yup.string().test("slug-format", "Slug must be lowercase with hyphens only", v => !v || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v)).max(255, "Slug is too long"),
  excerpt:     yup.string().min(10, "Excerpt must be at least 10 characters").required("Excerpt / Summary is required"),
  thumbnail:   yup.string(),
  pricing:     yup.string().oneOf(["free", "paid"], "Invalid pricing").required("Pricing is required"),
  paymentType: yup.string().when("pricing", {
    is:   "paid",
    then: s => s.required("Payment type is required for paid programs"),
  }),
  price:       yup.string(),
  level:       yup.string().oneOf(["BEGINNER", "INTERMEDIATE", "ADVANCED"], "Invalid level").required("Level is required"),
  categoryId:  yup.string(),
  tagline:     yup.string().max(500, "Tagline is too long"),
  featured:    yup.boolean().required(),

  format:    yup.string(),
  programFormatId: yup.string(),
  duration:  yup.string(),
  durationWeeks: yup.string()
    .required("Enter the duration in weeks")
    .test("weeks", `Whole number of weeks, 1 to ${MAX_DURATION_WEEKS}`, v => {
      const n = Number(v)
      return Number.isInteger(n) && n >= 1 && n <= MAX_DURATION_WEEKS
    }),
  hoursPerWeek: yup.string().max(20, "Keep it short, e.g. 8 to 10"),
  startDate: yup.string().when("format", {
    is:   (f: string) => ["Cohort Based", "Live Online", "Blended"].includes(f),
    then: s => s.required("Start date is required for this format"),
  }),
  endDate:   yup.string().when("format", {
    is:   (f: string) => ["Cohort Based", "Live Online", "Blended"].includes(f),
    then: s => s.required("End date is required for this format"),
  }),
  cohortSize: yup.string().when("format", {
    is:   "Cohort Based",
    then: s => s.required("Cohort size is required"),
  }),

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
  })).when("format", {
    is:   (f: string) => ["Cohort Based", "Live Online", "Blended"].includes(f),
    then: s => s.min(1, "At least one facilitator is required for this format"),
  }),

  // Step 5
  faqs: yup.array(yup.object({
    q: yup.string().required("Question is required"),
    a: yup.string(),
  })).min(1, "At least one FAQ is required"),
})

export const STEP_FIELDS: Record<number, (keyof ProgramFormValues)[]> = {
  1: ["title", "slug", "excerpt", "thumbnail", "pricing", "paymentType", "price", "level", "categoryId", "tagline", "featured", "format", "duration", "durationWeeks", "hoursPerWeek", "startDate", "endDate", "cohortSize", "welcomeNote"],
  2: ["overview", "entryRequirements", "targetAudience", "learningObjectives", "whatIsIncluded"],
  3: ["outlineIntro", "curriculum"],
  4: ["facilitators"],
  5: ["faqs"],
}

// ── Inline field error ────────────────────────────────────────────────────────

/** Gives every rubric picker inside the editor (assignment blocks) this
 *  programme's scope, so it can offer and create programme-specific rubrics.
 *  A programme that hasn't been saved yet has no id, so no scope. */
export function ProgramModal(props: React.ComponentProps<typeof ProgramModalInner>) {
  return (
    <RubricScopeProvider value={props.program ? { courseId: props.program.id, courseTitle: props.program.title } : null}>
      <ProgramModalInner {...props} />
    </RubricScopeProvider>
  )
}

// ── Category · Level · Programme type ────────────────────────────────────────

export function ProgramModalInner({
  program, categories, formats, onSave, onClose, editRequest,
}: {
  program:    Program | null
  categories: Category[]
  formats:    { id: string; name: string }[]
  onSave:     (values: ProgramFormValues) => Promise<void>
  onClose:    () => void
  /** Set when editing the pending copy of a live programme. */
  editRequest?: { kind: "MINOR" | "MAJOR" | "FULL"; status: string; decisionNote?: string | null }
}) {
  const [step,        setStep]        = useState(1)
  const [saving,      setSaving]      = useState(false)
  const [serverError, setServerError] = useState("")

  const defaultValues: ProgramFormValues = program ? {
    // Admin-only fields keep their blanks; the instructor payload never sends them.
    ...EMPTY_FORM,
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
    format:      program.format     ?? "",
    programFormatId: program.programFormatId ?? "",
    duration:    program.duration   ?? "",
    durationWeeks: parseDuration(program.duration).weeks,
    hoursPerWeek:  parseDuration(program.duration).hoursPerWeek,
    startDate:   program.startDate  ?? "",
    endDate:     program.endDate    ?? "",
    cohortSize:  program.cohortSize != null ? String(program.cohortSize) : "",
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
                orientation: String(l.orientation ?? ""),
                blocks:      Array.isArray(l.blocks) ? l.blocks as ContentBlock[] : [],
                // Not edited here, but carried through so a save keeps them.
                ...pickLessonExtras(l),
              }))
            : [],
        }))
      : [],
    facilitators: readProgrammeFacilitators(program.facilitators),
    faqs: Array.isArray(program.faqs) ? (program.faqs as FaqItem[]) : [],
  } : EMPTY_FORM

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

  // Format-aware config
  const watchedFormat = watch("format")
  const formatCfg     = FORMAT_CONFIGS[watchedFormat] ?? DEFAULT_FORMAT_CFG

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
    if (formatCfg.endEditable) return
    const weeks = parseInt(watchedWeeks ?? "") || 0
    if (watchedStartDate && weeks > 0) {
      const d = new Date(watchedStartDate)
      d.setDate(d.getDate() + weeks * 7)
      setValue("endDate", d.toISOString().split("T")[0], { shouldValidate: false, shouldDirty: false })
    }
  }, [watchedStartDate, watchedWeeks, formatCfg.endEditable, setValue])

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
              {editRequest ? (editRequest.kind === "MINOR" ? "Minor edit request" : "Major edit request") : program ? "Edit Program" : "New Program"}
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-white/70 uppercase tracking-wider">
              {STEPS[step - 1].label}
            </span>
          </div>
          <h2 className="text-[18px] font-extrabold text-white leading-tight">
            {program ? program.title : "Create Program"}
          </h2>
          <p className="text-[12px] text-white/80 mt-1">
            {STEPS[step - 1].desc}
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
          {editRequest && (
            <div className="rounded-[12px] border border-[#D9D3FF] bg-[#F7F5FF] px-4 py-3 text-[13px] text-[#3D3480]">
              <p className="font-bold">You&apos;re editing a draft copy of a live program.</p>
              <p className="mt-0.5">
                Learners keep seeing the current version. Save as often as you like, then choose <span className="font-semibold">Submit edit for review</span> from the program&apos;s menu.
                {editRequest.kind === "MINOR" && " This is a minor edit: change wording only. Adding, removing or reordering anything, or changing quizzes, assignments or settings, will be refused when you submit."}
              </p>
              {editRequest.status === "CHANGES_REQUESTED" && editRequest.decisionNote && (
                <p className="mt-2 text-amber-900 bg-amber-50 border border-amber-200 rounded-[8px] px-3 py-2 whitespace-pre-line">
                  <span className="font-semibold">The administrator asked for changes: </span>{editRequest.decisionNote}
                </p>
              )}
            </div>
          )}
          {serverError && (
            <p className="text-[12px] text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{serverError}</p>
          )}

          {/* Step 1 — Basic Info + Programme Info (merged) */}
          {step === 1 && <>
            <Field label="Thumbnail" required>
              <Controller
                name="thumbnail"
                control={control}
                render={({ field }) => <ImageUploadField value={field.value} onChange={field.onChange} label="thumbnail" />}
              />
            </Field>
            <Field label="Title" required>
              <input autoFocus {...register("title")} className={inputCls} placeholder="e.g. Policy Leadership Program" />
              <FieldError msg={errors.title?.message} />
            </Field>
            <Field label="Slug" hint="auto-generated, read only">
              <input
                {...register("slug")}
                readOnly
                className={`${inputCls} bg-[#FAFAFF] text-[#69708A] cursor-default`}
              />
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
            <Field label="Tagline" hint="Optional subtitle">
              <input {...register("tagline")} className={inputCls} placeholder="e.g. Master results-based frameworks and evaluation methods" />
              <FieldError msg={errors.tagline?.message} />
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

            <div className="flex items-center gap-6 pt-1">
              <Controller
                name="featured"
                control={control}
                render={({ field }) => <Toggle label="Featured" checked={!!field.value} onChange={field.onChange} />}
              />
            </div>

            {/* Programme details */}
            <div className="border-t border-[#DFE2ED] pt-4">
              <p className="text-[11px] font-bold text-[#69708A] uppercase tracking-[0.4px] mb-3">Program Details</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Duration (weeks)" required hint="How long the program runs">
                  <input type="number" min={1} max={MAX_DURATION_WEEKS} step={1} inputMode="numeric" {...register("durationWeeks")} className={inputCls} placeholder="e.g. 7" />
                  <FieldError msg={errors.durationWeeks?.message} />
                </Field>
                <Field label="Study time per week" hint="optional, in hours, e.g. 8 to 10">
                  <input {...register("hoursPerWeek")} className={inputCls} placeholder="e.g. 8 to 10" />
                  <FieldError msg={errors.hoursPerWeek?.message} />
                </Field>
                {watchedDurationText && (
                  <p className="sm:col-span-2 text-[12px] text-[#69708A] -mt-1">
                    Shown on the program page as <span className="font-bold text-[#171C35]">{watchedDurationText}</span>
                  </p>
                )}
                {formatCfg.showDates && <>
                  <Field label="Start Date" required>
                    <input type="date" {...register("startDate")} className={inputCls} />
                    <FieldError msg={errors.startDate?.message} />
                  </Field>
                  <Field label="End Date" hint={formatCfg.endHint} required>
                    <input
                      type="date"
                      {...register("endDate")}
                      readOnly={!formatCfg.endEditable}
                      className={`${inputCls} ${!formatCfg.endEditable ? "bg-[#FAFAFF] text-[#69708A] cursor-default" : ""}`}
                    />
                    <FieldError msg={errors.endDate?.message} />
                  </Field>
                </>}
                {formatCfg.showCohortSize && (
                  <Field label="Cohort Size" required>
                    <input type="number" min="1" {...register("cohortSize")} className={inputCls} placeholder="e.g. 35" />
                    <FieldError msg={errors.cohortSize?.message} />
                  </Field>
                )}
              </div>
            </div>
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

          {/* Step 4 — Facilitators */}
          {step === 4 && <>
            {formatCfg.facilitatorRequired && (
              <p className="text-[12px] text-[#6655DF] bg-[#EEECFF] rounded-[10px] px-3 py-2">
                At least one facilitator is required for <strong>{watchedFormat}</strong> programs.
              </p>
            )}
            <Controller
              name="facilitators"
              control={control}
              render={({ field }) => (
                <FacilitatorPicker value={field.value ?? []} onChange={field.onChange} />
              )}
            />
            {(errors.facilitators as { message?: string } | undefined)?.message && (
              <p className="text-[12px] text-red-600">{(errors.facilitators as { message?: string }).message}</p>
            )}
          </>}

          {/* Step 5 — FAQs */}
          {step === 5 && <>
            <p className="text-[13px] text-[#69708A] leading-relaxed">
              Add frequently asked questions shown in an accordion on the program page. At least one FAQ is required.
            </p>
            <FaqEditor control={control} register={register} errors={errors} />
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
                {saving ? "Saving…" : editRequest ? "Save draft" : program ? "Save Changes" : "Create Program"}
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
