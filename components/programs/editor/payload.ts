// Turns the programme editor's form values into the API body both the admin
// and instructor programme pages save. Role-specific fields (analytics,
// grading, status) are added by the admin page on top of this.

import { slugify } from "@/lib/slug"
import { facilitatorsPayload } from "@/components/facilitators/types"
import { pickLessonExtras, type ProgramFormValues } from "./parts"

/** An empty rich-text editor still holds "<p></p>"; store that as no note. */
function richOrNull(html: string | undefined): string | null {
  const text = (html ?? "").replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim()
  return text ? (html ?? "").trim() : null
}

function nonEmptyStrings(arr: string[]): string[] | null {
  const f = arr.filter(s => s.trim())
  return f.length > 0 ? f : null
}

function orNull<T>(arr: T[]): T[] | null {
  return arr.length > 0 ? arr : null
}

function curriculumPayload(curriculum: ProgramFormValues["curriculum"]) {
  return curriculum
    .filter(m => m.title.trim())
    .map(m => ({
      id:    m.id || crypto.randomUUID(),
      title: m.title,
      desc:  m.desc || null,
      lessons: m.lessons
        .filter(l => l.title.trim())
        .map(l => ({
          id:          l.id || crypto.randomUUID(),
          title:       l.title,
          description: l.description || null,
          orientation: l.orientation || null,
          blocks:      l.blocks ?? [],
          // Authored duration and AI brief — dropping them loses them on save.
          ...pickLessonExtras(l as unknown as Record<string, unknown>),
        })),
    }))
}

export function programPayload(values: ProgramFormValues) {
  const paid = values.pricing === "paid"
  return {
    title:       values.title,
    slug:        values.slug || slugify(values.title),
    excerpt:     values.excerpt,
    thumbnail:   values.thumbnail || null,
    pricing:     values.pricing,
    paymentType: paid ? (values.paymentType || null) : null,
    price:       paid ? (parseFloat(values.price) || 0) : 0,
    level:       values.level,
    categoryId:  values.categoryId || null,
    featured:    values.featured,
    manualReview: values.manualReview,

    tagline:         values.tagline   || null,
    duration:        values.duration  || null,
    format:          values.format    || null,
    programFormatId: values.programFormatId || null,
    startDate:       values.startDate || null,
    endDate:         values.endDate   || null,
    cohortSize:      values.cohortSize ? parseInt(values.cohortSize) : null,

    overview:           values.overview || null,
    outlineIntro:       values.outlineIntro?.trim() || null,
    entryRequirements:  values.entryRequirements.trim(),
    welcomeNote:        richOrNull(values.welcomeNote),
    targetAudience:     nonEmptyStrings(values.targetAudience),
    learningObjectives: nonEmptyStrings(values.learningObjectives),
    whatIsIncluded:     nonEmptyStrings(values.whatIsIncluded),
    curriculum:         orNull(curriculumPayload(values.curriculum)),
    // Directory picks carry facilitatorId; the server re-reads them from the directory.
    facilitators:       orNull(facilitatorsPayload(values.facilitators)),
    faqs:               orNull(values.faqs.filter(f => f.q.trim())),
  }
}
