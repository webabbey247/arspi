/**
 * What an instructor may edit on a programme, and the check that tells a
 * wording-only (minor) edit from a structural (major) one.
 *
 * Client-safe: no DB access, so the editor can run the same check before
 * submitting and show the instructor what to undo.
 */
import { z } from "zod"

const facilitatorSchema = z.object({
  // Set when picked from the directory; the server refreshes the rest from it.
  facilitatorId: z.string().max(64).optional(),
  name:        z.string().min(1),
  imageUrl:    z.string().nullable().optional(),
  title:       z.string().min(1),
  bio:         z.string().min(1),
  credentials: z.string().nullable().optional(),
})

const lessonSchema = z.object({
  id:          z.string().optional(),
  title:       z.string(),
  description: z.string().nullable().optional(),
  orientation: z.string().nullable().optional(),
  blocks:      z.array(z.any()).optional(),
  estimatedMinutes: z.number().int().min(1).max(600).nullable().optional(),
  // Planning metadata from the AI chapter agent. zod strips unknown keys, so
  // these must be listed or every save would silently drop them.
  focus:        z.enum(["teach", "practice", "assess", "reflect"]).optional(),
  brief:        z.string().optional(),
  mustCover:    z.array(z.string()).optional(),
  mustNotCover: z.array(z.string()).optional(),
})

/** The fields an instructor can change on a programme they're assigned to. */
export const instructorProgramSchema = z.object({
  title:        z.string().min(3).max(255).optional(),
  slug:         z.string().min(2).max(255)
    .check(z.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase with hyphens only"))
    .optional(),
  excerpt:      z.string().min(10).optional(),
  thumbnail:    z.string().nullable().optional(),
  pricing:      z.enum(["free", "paid"]).optional(),
  paymentType:  z.string().nullable().optional(),
  price:        z.number().min(0).optional(),
  level:        z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional(),
  featured:     z.boolean().optional(),
  predefinedAnalytics: z.boolean().optional(),
  categoryId:   z.string().nullable().optional(),
  tagline:        z.string().nullable().optional(),
  duration:       z.string().nullable().optional(),
  format:         z.string().nullable().optional(),
  programFormatId: z.string().nullable().optional(),
  startDate:      z.string().nullable().optional(),
  endDate:        z.string().nullable().optional(),
  cohortSize:     z.number().int().positive().nullable().optional(),
  rating:         z.number().min(0).max(5).nullable().optional(),
  reviewCount:    z.number().int().min(0).nullable().optional(),
  enrolledCount:  z.number().int().min(0).nullable().optional(),
  countriesCount: z.number().int().min(0).nullable().optional(),
  overview:           z.string().nullable().optional(),
  outlineIntro:       z.string().max(5000).nullable().optional(),
  entryRequirements:  z.string().trim().min(1).max(1000).optional(),
  /** Course-home welcome (rich text). The editor suggests 150 to 300 words. */
  welcomeNote:        z.string().max(20000).nullable().optional(),
  targetAudience:     z.array(z.string()).nullable().optional(),
  learningObjectives: z.array(z.string()).nullable().optional(),
  curriculum:         z.array(z.object({
    id:      z.string().optional(),
    title:   z.string(),
    desc:    z.string().nullable().optional(),
    lessons: z.array(lessonSchema).optional(),
  })).nullable().optional(),
  whatIsIncluded:     z.array(z.string()).nullable().optional(),
  faqs:               z.array(z.object({ q: z.string(), a: z.string() })).nullable().optional(),
  facilitators:       z.array(facilitatorSchema).nullable().optional(),
})

export type InstructorProgramInput = z.infer<typeof instructorProgramSchema>

/** Every key of the schema: the shape of a revision's `content`. */
export const EDITABLE_FIELDS = Object.keys(instructorProgramSchema.shape) as (keyof InstructorProgramInput)[]

/** A revision's content: every editable field, present (null when empty). */
export type ProgramContent = { [K in keyof InstructorProgramInput]-?: InstructorProgramInput[K] | null }

export type EditMode =
  /** Draft programme: edits save straight to it, as before. */
  | "direct"
  /** Published, no active learners: any edit, via a reviewed copy. */
  | "full"
  /** Published with active learners: wording-only edits, via a reviewed copy. */
  | "minor_only"

export function editModeFor(status: string, activeLearners: number): EditMode {
  if (status !== "PUBLISHED") return "direct"
  return activeLearners > 0 ? "minor_only" : "full"
}

// ── Minor-change check ─────────────────────────────────────────────────────

/** Plain-text fields whose wording can change in a minor edit. */
const TEXT_FIELDS = new Set<string>([
  "title", "excerpt", "tagline", "overview", "outlineIntro", "welcomeNote",
  // Swapping a broken or poor cover image isn't structural.
  "thumbnail",
])
/** String lists: wording may change, the number of items may not. */
const TEXT_LIST_FIELDS = new Set<string>(["targetAudience", "learningObjectives", "whatIsIncluded"])

/** Per block type, the keys whose wording may change. Anything else on the
 *  block (urls, answer keys, points, due days, rubric…) must stay the same. */
const BLOCK_TEXT_KEYS: Record<string, string[]> = {
  text:          ["content"],
  video:         ["caption"],
  image:         ["caption"],
  diagram:       ["code", "caption"],
  document:      ["title"],
  pdf:           ["title"],
  survey:        ["title"],
  quiz:          ["question", "explanation"],
  questionnaire: ["title"],
  assignment:    ["title", "instructions"],
}
const LESSON_TEXT_KEYS = ["title", "description", "orientation", "brief", "mustCover", "mustNotCover"]

const BLOCK_LABEL: Record<string, string> = {
  text: "text", video: "video", image: "image", diagram: "diagram", document: "document",
  pdf: "PDF", survey: "survey", quiz: "quiz", questionnaire: "questionnaire", assignment: "assignment",
}

/** Friendly names for block and lesson keys in the "undo these" list. */
const KEY_LABEL: Record<string, string> = {
  correctIndex: "correct answer", points: "points", dueInDays: "due days",
  submissionType: "submission type", rubricId: "rubric", isFinalProject: "final-project setting",
  url: "link or file", fileName: "file", fileSize: "file", estimatedMinutes: "estimated time",
  focus: "lesson focus",
}
const keyLabel = (k: string) => KEY_LABEL[k] ?? k

const FIELD_LABEL: Record<string, string> = {
  slug: "Web address (slug)", pricing: "Pricing", paymentType: "Payment type", price: "Price",
  level: "Level", featured: "Featured", predefinedAnalytics: "Public metrics", categoryId: "Category",
  duration: "Duration", format: "Format", programFormatId: "Format", startDate: "Start date",
  endDate: "End date", cohortSize: "Cohort size", rating: "Rating", reviewCount: "Review count",
  enrolledCount: "Enrolled count", countriesCount: "Countries count",
  targetAudience: "Who it's for", learningObjectives: "What you'll learn",
  whatIsIncluded: "What's included", faqs: "FAQs", facilitators: "Facilitators",
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v)
const arr = (v: unknown): unknown[] => Array.isArray(v) ? v : []
const emptyish = (v: unknown) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0)

/** Deep equality for JSON values, treating missing, null and "" alike. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (emptyish(a) && emptyish(b)) return true
  if (Array.isArray(a) || Array.isArray(b)) {
    const x = arr(a), y = arr(b)
    return x.length === y.length && x.every((v, i) => sameValue(v, y[i]))
  }
  if (isObj(a) && isObj(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)])
    for (const k of keys) if (!sameValue(a[k], b[k])) return false
    return true
  }
  if (typeof a === "number" || typeof b === "number") return Number(a) === Number(b)
  return a === b
}

function compareBlock(a: Obj, b: Obj, where: string, out: string[]) {
  const type = String(a.type ?? "")
  const label = BLOCK_LABEL[type] ?? "block"
  if (a.type !== b.type) { out.push(`${where}: a ${label} block was changed to another type.`); return }

  const allowed = new Set(["id", "type", ...(BLOCK_TEXT_KEYS[type] ?? [])])
  // Lists whose items are wording but whose length is structure.
  if (type === "quiz")          allowed.add("options").add("variants")
  if (type === "questionnaire") allowed.add("questions")

  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  const changed: string[] = []
  for (const k of keys) if (!allowed.has(k) && !sameValue(a[k], b[k])) changed.push(k)
  if (changed.length) out.push(`${where}: the ${label} block's ${[...new Set(changed.map(keyLabel))].join(", ")} changed.`)

  if (type === "quiz") {
    if (arr(a.options).length !== arr(b.options).length) {
      out.push(`${where}: answer options were added or removed in a quiz.`)
    }
    const va = arr(a.variants), vb = arr(b.variants)
    if (va.length !== vb.length) {
      out.push(`${where}: alternative quiz questions were added or removed.`)
    } else {
      va.forEach((v, i) => {
        const x = isObj(v) ? v : {}, y = isObj(vb[i]) ? vb[i] as Obj : {}
        if (arr(x.options).length !== arr(y.options).length || !sameValue(x.correctIndex, y.correctIndex)) {
          out.push(`${where}: the options or correct answer of an alternative quiz question changed.`)
        }
      })
    }
  }
  if (type === "questionnaire" && arr(a.questions).length !== arr(b.questions).length) {
    out.push(`${where}: questions were added or removed in a questionnaire.`)
  }
}

function compareCurriculum(base: unknown, next: unknown, out: string[]) {
  const ca = arr(base).filter(isObj), cb = arr(next).filter(isObj)
  if (ca.length !== cb.length || ca.some((c, i) => c.id !== cb[i].id)) {
    out.push("Modules were added, removed or reordered.")
    return
  }
  ca.forEach((chA, ci) => {
    const chB = cb[ci]
    const modName = `Module ${ci + 1}`
    const la = arr(chA.lessons).filter(isObj), lb = arr(chB.lessons).filter(isObj)
    if (la.length !== lb.length || la.some((l, i) => l.id !== lb[i].id)) {
      out.push(`${modName}: lessons were added, removed or reordered.`)
      return
    }
    la.forEach((lA, li) => {
      const lB = lb[li]
      const where = `${modName}, lesson ${li + 1}`
      const keys = new Set([...Object.keys(lA), ...Object.keys(lB)])
      const changed = [...keys].filter(k => k !== "id" && k !== "blocks"
        && !LESSON_TEXT_KEYS.includes(k) && !sameValue(lA[k], lB[k]))
      if (changed.length) out.push(`${where}: ${changed.map(keyLabel).join(", ")} changed.`)

      const ba = arr(lA.blocks).filter(isObj), bb = arr(lB.blocks).filter(isObj)
      if (ba.length !== bb.length || ba.some((b, i) => b.id !== bb[i].id)) {
        out.push(`${where}: content blocks were added, removed or reordered.`)
        return
      }
      ba.forEach((b, bi) => compareBlock(b, bb[bi], where, out))
    })
  })
}

/**
 * Lists every change that goes beyond wording. Empty means the edit is
 * minor. Each entry is a sentence the instructor can act on.
 */
export function structuralChanges(base: Partial<ProgramContent>, next: Partial<ProgramContent>): string[] {
  const out: string[] = []
  const b = base as Obj, n = next as Obj
  for (const field of EDITABLE_FIELDS) {
    if (field === "curriculum") continue
    if (sameValue(b[field], n[field])) continue
    if (TEXT_FIELDS.has(field)) continue
    if (TEXT_LIST_FIELDS.has(field)) {
      if (arr(b[field]).length !== arr(n[field]).length) {
        out.push(`${FIELD_LABEL[field]}: items were added or removed.`)
      }
      continue
    }
    if (field === "faqs") {
      if (arr(b.faqs).length !== arr(n.faqs).length) out.push("FAQs: questions were added or removed.")
      continue
    }
    if (field === "facilitators") {
      const ids = (v: unknown) => arr(v).map(f => isObj(f) ? String(f.facilitatorId || f.name || "") : "")
      if (!sameValue(ids(b.facilitators), ids(n.facilitators))) {
        out.push("Facilitators: people were added, removed or reordered.")
      }
      continue
    }
    out.push(`${FIELD_LABEL[field] ?? field} changed.`)
  }
  compareCurriculum(b.curriculum, n.curriculum, out)
  return out
}
