import { Category, CourseLevel } from "@/components/programs/editor/parts"
// Types and small helpers shared by the programs list page and the
// programme editor (ProgramEditor.tsx).

// ── Types ─────────────────────────────────────────────────────────────────────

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
  status?:      "DRAFT" | "PUBLISHED" | "ARCHIVED"
  /** Set while this programme awaits an admin's approval. */
  submittedForReviewAt?: string | null
  instructorId: string
  instructor:   { id: string; email: string; profile: { firstName: string | null; lastName: string | null } | null }
  categoryId:   string | null
  category:     Category | null
  createdAt:    string
  updatedAt:    string
  _count:       { enrollments: number }
  /** Learners currently taking it (list rows only). */
  activeLearners?: number
  /** The open edit request on a live programme (list rows only). */
  editRequest?: import("@/components/programs/EditRequestDialogs").EditRequestSummary | null

  tagline:            string | null
  duration:           string | null
  format:             string | null
  programFormatId?:   string | null
  startDate:          string | null
  endDate:            string | null
  cohortSize:         number | null
  rating:             number | null
  reviewCount:        number | null
  enrolledCount:      number | null
  countriesCount:     number | null
  overview:           string | null
  outlineIntro:       string | null
  entryRequirements?: string
  welcomeNote?:       string | null
  targetAudience:     unknown | null
  learningObjectives: unknown | null
  curriculum:         unknown | null
  whatIsIncluded:     unknown | null
  faqs:               unknown | null
  facilitators:       unknown | null
}
