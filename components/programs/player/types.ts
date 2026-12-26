import type { ContentBlock } from "@/components/forms/ContentBlockEditor"
import type { FlatLesson } from "@/lib/curriculum-progress"
import type { EnrollmentStatus } from "@/lib/enrollment-status"

export type Lesson = {
  id?: string
  title: string
  description?: string | null
  /** Optional rich-text intro, rendered above the lesson content. */
  orientation?: string | null
  blocks?: ContentBlock[]
}
export type Chapter = { id?: string; title: string; desc?: string | null; lessons?: Lesson[] }

export type FlatEntry = FlatLesson<Lesson>

export type Facilitator = {
  name?: string; imageUrl?: string | null; title?: string
  bio?: string; credentials?: string | null
}

export type ProgramDetail = {
  id: string; title: string; slug: string; thumbnail: string | null
  tagline: string | null; overview: string | null; level: string
  duration: string | null; format: string | null
  rating: number | null; reviewCount: number | null
  enrolledCount: number | null; countriesCount: number | null
  learningObjectives: unknown; targetAudience: unknown; facilitators: unknown
  category: { name: string } | null
  curriculum: unknown
  gradingEnabled: boolean
  quizWeight: number; projectWeight: number
  passMark: number; componentPassMark: number
  /** Null while the programme has no assigned instructor. */
  instructor: { email: string; profile: { firstName: string | null; lastName: string | null } | null } | null
}

export type Certificate = { verifyCode: string }

export type ApiResponse = {
  program:       ProgramDetail
  enrollment:    { status: EnrollmentStatus; enrolledAt: string; completedAt: string | null }
  totalLessons:  number
  completedIds:  string[]
  passedQuizIds: string[]
  certificate:   Certificate | null
}

export type TabKey = "lesson" | "overview" | "assessments" | "timetable" | "resources" | "instructors"

/** A downloadable gathered from an unlocked section, for the Resources tab. */
export type ResourceItem = {
  block: Extract<ContentBlock, { type: "pdf" | "document" | "survey" }>
  chapter: string
  lesson: string
}

/** Staff preview: the learner's player, read-only. Data comes from the staff
 *  preview API (no enrolment needed), quiz answers are checked without being
 *  recorded, and lesson ticks live only in this tab. */
export type PlayerPreview = {
  /** Where "back" goes — the staff member's own programme page. */
  backHref: string
  role: "ADMIN" | "INSTRUCTOR"
}

export function chaptersOf(curriculum: unknown): Chapter[] {
  return Array.isArray(curriculum) ? (curriculum as Chapter[]) : []
}
