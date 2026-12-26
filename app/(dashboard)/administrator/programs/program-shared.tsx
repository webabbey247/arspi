import { Category, CourseLevel } from "@/components/programs/editor/parts"
// Types and small helpers shared by the programs list page and the
// programme editor (ProgramEditor.tsx).

// ── Types ─────────────────────────────────────────────────────────────────────

export type CourseStatus = "DRAFT" | "PUBLISHED"

export type Program = {
  id:           string
  title:        string
  slug:         string
  excerpt:      string
  thumbnail:    string | null
  price:        number
  pricing:      string
  paymentType:  string | null
  level:        CourseLevel
  featured:     boolean
  manualReview?: boolean
  predefinedAnalytics: boolean
  status:       CourseStatus
  /** Null until assigned for review. */
  instructorId: string | null
  instructor:   { id: string; email: string; profile: { firstName: string | null; lastName: string | null } | null } | null
  /** Set while the assigned instructor's submission awaits approval. */
  submittedForReviewAt?: string | null
  submissionNote?:       string | null
  categoryId:   string | null
  category:     Category | null

  programLevelId:   string | null
  programLevel:     { id: string; name: string; slug: string } | null
  programFormatId:  string | null
  programFormat:    { id: string; name: string; slug: string } | null
  programPricingId: string | null
  programPricing:   { id: string; name: string; slug: string } | null

  gradingEnabled?:          boolean
  quizWeight?:              number
  projectWeight?:           number
  passMark?:                number
  componentPassMark?:       number
  maxQuizAttempts?:         number
  attemptCooldownHours?:    number
  maxProjectResubmissions?: number

  createdAt:    string
  updatedAt:    string
  _count:       { enrollments: number }
  /** Active or paid learners (list rows only). Above zero: can't be archived. */
  activeLearners?: number

  tagline:            string | null
  duration:           string | null
  format:             string | null
  startDate:          string | null
  endDate:            string | null
  cohortSize:         number | null
  rating:             number | null
  reviewCount:        number | null
  enrolledCount:      number | null
  countriesCount:     number | null
  // Long-form columns. GET /api/programs does NOT return these — it would
  // ship 1.3 MB instead of 62 KB — so they are absent on a list row and
  // present only on a record fetched by id. Optional on purpose: the modal's
  // defaults fall back to "" / [], so reading them off a list row would
  // silently blank the programme on save rather than fail loudly.
  overview?:           string | null
  outlineIntro?:        string | null
  entryRequirements?:   string
  welcomeNote?:         string | null
  targetAudience?:     unknown | null
  learningObjectives?: unknown | null
  curriculum?:         unknown | null
  whatIsIncluded?:     unknown | null
  faqs?:               unknown | null
  facilitators?:       unknown | null
}

export type Tab = "programs" | "categories" | "levels" | "facilitators" | "rubrics" | "formats" | "pricing"

export type Lookup = {
  id: string
  name: string
  slug: string
  createdAt: string
  _count: { courses: number }
}

export type LookupKind = "level" | "format" | "pricing"

export const LOOKUP_LABEL: Record<LookupKind, { singular: string; plural: string; placeholder: string; description: string }> = {
  level:   { singular: "Level",   plural: "Levels",   placeholder: "e.g. Beginner",     description: "Create a new program level." },
  format:  { singular: "Format",  plural: "Formats",  placeholder: "e.g. Online Live",  description: "Create a new program format." },
  pricing: { singular: "Pricing option", plural: "Pricing", placeholder: "e.g. Free", description: "Create a new pricing option." },
}

export const LOOKUP_ENDPOINT: Record<LookupKind, string> = {
  level:   "/api/programs/levels",
  format:  "/api/programs/formats",
  pricing: "/api/programs/pricing",
}

export const LOOKUP_RESPONSE_KEY: Record<LookupKind, "levels" | "formats" | "pricing"> = {
  level:   "levels",
  format:  "formats",
  pricing: "pricing",
}

export function instructorName(p: Program) {
  if (!p.instructor) return "Unassigned"
  const prof = p.instructor.profile
  if (prof?.firstName || prof?.lastName) {
    return [prof.firstName, prof.lastName].filter(Boolean).join(" ")
  }
  return p.instructor.email
}

/** Parses a numeric form field, falling back rather than writing NaN. */
export function intOr(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") return fallback
  const n = Number(value)
  return Number.isInteger(n) ? n : fallback
}
