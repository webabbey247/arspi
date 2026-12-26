import { db } from "@/lib/db"
import { revalidateTag, revalidatePath } from "next/cache"
import { CourseLevel, CourseStatus } from "@prisma/client"
import { notifySafely } from "@/services/notification.service"
import { notifyEnrolment } from "@/services/notification-events.service"
import { sendEnrollmentConfirmation } from "@/services/enrollment-email.service"
import { accessEndDate } from "@/lib/enrollment-access"
import { slugify } from "@/lib/slug"
import { curriculumMinutes } from "@/lib/lesson-duration"
import type { EnrollmentStatus } from "@/lib/enrollment-status"

export type { CourseLevel, CourseStatus }

/** Tag for /api/programs/public listing cache. */
export const PROGRAMS_PUBLIC_TAG = "programs:public"

export function bumpProgramsPublicCache() {
  revalidateTag(PROGRAMS_PUBLIC_TAG, "max")
}

/** The public program detail page reads straight from Prisma (no tagged
 *  fetch), so it's untouched by bumpProgramsPublicCache() above — without
 *  this, a path that was ever rendered as "not found" (e.g. visited before
 *  the program was created/published) stays cached as a 404 indefinitely,
 *  since the page has no revalidate window of its own. Call this with the
 *  program's slug on create/update/delete so the change is visible immediately. */
export function bumpProgramDetailCache(slug: string) {
  revalidatePath(`/programs/${slug}`)
}

// ── Types ────────────────────────────────────────────────────────────────────

export type ProgramCategoryRow = {
  id:        string
  name:      string
  slug:      string
  createdAt: Date
  _count:    { courses: number }
}

export type ProgramRow = {
  id:          string
  title:       string
  slug:        string
  excerpt:     string
  thumbnail:   string | null
  price:       number
  pricing:     string
  paymentType: string | null
  level:       CourseLevel
  featured:    boolean
  manualReview: boolean
  predefinedAnalytics: boolean
  status:      CourseStatus

  tagline:              string | null
  duration:             string | null
  format:               string | null
  startDate:            string | null
  endDate:              string | null
  cohortSize:           number | null
  rating:               number | null
  reviewCount:          number | null
  enrolledCount:        number | null
  countriesCount:       number | null

  overview:             string | null
  outlineIntro:         string | null
  entryRequirements:    string
  welcomeNote:          string | null
  targetAudience:       unknown | null
  learningObjectives:   unknown | null
  curriculum:           unknown | null
  whatIsIncluded:       unknown | null
  faqs:                 unknown | null

  facilitators:         unknown | null

  // Assessment & grading policy (see services/assessment.service.ts)
  gradingEnabled:          boolean
  quizWeight:              number
  projectWeight:           number
  passMark:                number
  componentPassMark:       number
  maxQuizAttempts:         number
  attemptCooldownHours:    number
  maxProjectResubmissions: number
  assignmentsInCoursework: boolean

  /** Null until an admin assigns the programme to an instructor. */
  instructorId: string | null
  instructor:  {
    id:      string
    email:   string
    profile: { firstName: string | null; lastName: string | null } | null
  } | null
  categoryId: string | null
  category:   ProgramCategoryRow | null

  programLevelId:   string | null
  programLevel:     { id: string; name: string; slug: string } | null
  programFormatId:  string | null
  programFormat:    { id: string; name: string; slug: string } | null
  programPricingId: string | null
  programPricing:   { id: string; name: string; slug: string } | null

  createdAt:  Date
  updatedAt:  Date
  _count:     { enrollments: number }
}

export type ProgramInput = {
  title:        string
  slug?:        string
  excerpt:      string
  thumbnail?:   string | null
  price?:       number
  pricing?:     string
  paymentType?: string | null
  level?:       CourseLevel
  featured?:    boolean
  manualReview?: boolean
  predefinedAnalytics?: boolean
  status?:      CourseStatus
  categoryId?:  string | null
  instructorId?: string

  programLevelId?:   string | null
  programFormatId?:  string | null
  programPricingId?: string | null

  tagline?:              string | null
  duration?:             string | null
  format?:               string | null
  startDate?:            string | null
  endDate?:              string | null
  cohortSize?:           number | null
  rating?:               number | null
  reviewCount?:          number | null
  enrolledCount?:        number | null
  countriesCount?:       number | null

  overview?:             string | null
  outlineIntro?:         string | null
  entryRequirements?:    string
  welcomeNote?:          string | null
  targetAudience?:       unknown | null
  learningObjectives?:   unknown | null
  curriculum?:           unknown | null
  whatIsIncluded?:       unknown | null
  faqs?:                 unknown | null

  facilitators?:         unknown | null

  /** Assessment & grading policy. Previously absent from this type, so the
   *  columns existed and were read by the assessment service but nothing
   *  could ever write them — every programme sat on the schema defaults. */
  gradingEnabled?:          boolean
  quizWeight?:              number
  projectWeight?:           number
  passMark?:                number
  componentPassMark?:       number
  maxQuizAttempts?:         number
  attemptCooldownHours?:    number
  maxProjectResubmissions?: number
}

export type ProgramServiceResult<T> =
  | { success: true;  data: T }
  | { success: false; error: string }

export type EnrollmentRow = {
  id:          string
  userId:      string
  courseId:    string
  status:      EnrollmentStatus
  enrolledAt:  Date
  completedAt: Date | null
  user: {
    id:      string
    email:   string
    profile: { firstName: string | null; lastName: string | null } | null
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const programInclude = {
  instructor: {
    select: {
      id:      true,
      email:   true,
      profile: { select: { firstName: true, lastName: true } },
    },
  },
  category:       { include: { _count: { select: { courses: true } } } },
  programLevel:   { select: { id: true, name: true, slug: true } },
  programFormat:  { select: { id: true, name: true, slug: true } },
  programPricing: { select: { id: true, name: true, slug: true } },
  _count:         { select: { enrollments: true } },
} as const

// ── Category CRUD ────────────────────────────────────────────────────────────

export async function getProgramCategories(): Promise<ProgramCategoryRow[]> {
  const rows = await db.category.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { courses: true } } },
  })
  return rows as unknown as ProgramCategoryRow[]
}

export async function createProgramCategory(
  name: string
): Promise<ProgramServiceResult<ProgramCategoryRow>> {
  const slug     = slugify(name)
  const existing = await db.category.findFirst({ where: { OR: [{ name }, { slug }] } })
  if (existing) return { success: false, error: "A category with this name already exists." }

  const row = await db.category.create({
    data:    { name, slug },
    include: { _count: { select: { courses: true } } },
  })
  bumpProgramsPublicCache()
  return { success: true, data: row as unknown as ProgramCategoryRow }
}

export async function updateProgramCategory(
  id:   string,
  name: string
): Promise<ProgramServiceResult<ProgramCategoryRow>> {
  const existing = await db.category.findUnique({ where: { id } })
  if (!existing) return { success: false, error: "Category not found." }

  const slug     = slugify(name)
  const conflict = await db.category.findFirst({ where: { OR: [{ name }, { slug }], NOT: { id } } })
  if (conflict) return { success: false, error: "A category with this name already exists." }

  const row = await db.category.update({
    where:   { id },
    data:    { name, slug },
    include: { _count: { select: { courses: true } } },
  })
  bumpProgramsPublicCache()
  return { success: true, data: row as unknown as ProgramCategoryRow }
}

export async function deleteProgramCategory(
  id: string
): Promise<ProgramServiceResult<null>> {
  const existing = await db.category.findUnique({
    where:   { id },
    include: { _count: { select: { courses: true } } },
  })
  if (!existing) return { success: false, error: "Category not found." }

  const count = (existing as unknown as ProgramCategoryRow)._count.courses
  if (count > 0) {
    return {
      success: false,
      error:   `Cannot delete: ${count} program(s) are assigned to this category.`,
    }
  }

  await db.category.delete({ where: { id } })
  bumpProgramsPublicCache()
  return { success: true, data: null }
}

// ── Program CRUD ─────────────────────────────────────────────────────────────

/** Listing-shaped fetch for /api/programs/public.
 *  Drops the heavy JSON columns (overview, targetAudience, learningObjectives,
 *  curriculum, whatIsIncluded, faqs, facilitators) and the unused
 *  category._count.courses aggregate — these are detail-page only. */
export type ProgramListingRow = {
  id:          string
  title:       string
  slug:        string
  excerpt:     string
  thumbnail:   string | null
  price:       number
  pricing:     string
  paymentType: string | null
  level:       CourseLevel
  featured:    boolean
  tagline:     string | null
  duration:    string | null
  /** Estimated study minutes; null when not worked out yet. */
  contentMinutes: number | null
  format:      string | null
  startDate:   string | null
  endDate:     string | null
  rating:      number | null
  reviewCount: number | null
  createdAt:   Date
  instructor:  {
    email:   string
    profile: { firstName: string | null; lastName: string | null } | null
  } | null
  category:        { id: string; name: string; slug: string } | null
  programLevel:    { id: string; name: string; slug: string } | null
  programFormat:   { id: string; name: string; slug: string } | null
  programPricing:  { id: string; name: string; slug: string } | null
  _count:          { enrollments: number }
}

/** The handful of fields a programme *card* needs — nothing else.
 *
 *  Exists because the detail page used to pull the full programme row (with
 *  curriculum JSON, facilitators, FAQs and overview) just to render related
 *  cards. Across ~190 prerendered pages that was the single biggest cost in
 *  the build, and it costs the same on every runtime revalidation. */
/** What the administrator's programme table actually renders.
 *
 *  Deliberately excludes curriculum, overview, faqs, facilitators and the
 *  other long-form JSON columns. Those are the bulk of a course row — the
 *  curriculum alone is 562 kB across the catalogue, and a single programme's
 *  reaches 228 kB — and the list shows none of it. Including them made
 *  GET /api/programs ship 1.3 MB; this shape is 62 kB.
 *
 *  Anything that edits a programme must re-fetch the full record by id first,
 *  or it will save a form that was populated from fields it never received. */
export type ProgramListRow = {
  facilitators: unknown | null
  /** Set while the assigned instructor's submission awaits an admin. */
  submittedForReviewAt: Date | null
  submissionNote:       string | null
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
  predefinedAnalytics: boolean
  status:       CourseStatus
  duration:     string | null
  startDate:    string | null
  endDate:      string | null
  instructorId: string | null
  instructor:   { id: string; email: string; profile: { firstName: string | null; lastName: string | null } | null } | null
  categoryId:   string | null
  category:     ProgramCategoryRow | null
  programLevelId:   string | null
  programLevel:     { id: string; name: string; slug: string } | null
  programFormatId:  string | null
  programFormat:    { id: string; name: string; slug: string } | null
  programPricingId: string | null
  programPricing:   { id: string; name: string; slug: string } | null
  createdAt:    Date
  updatedAt:    Date
  _count:       { enrollments: number }
}

export async function getProgramList(filters?: {
  categoryId?:   string
  level?:        CourseLevel
  featured?:     boolean
  instructorId?: string
  status?:       CourseStatus
}): Promise<ProgramListRow[]> {
  const rows = await db.course.findMany({
    where: {
      ...(filters?.categoryId   !== undefined && { categoryId:   filters.categoryId }),
      ...(filters?.level        !== undefined && { level:        filters.level }),
      ...(filters?.featured     !== undefined && { featured:     filters.featured }),
      ...(filters?.instructorId !== undefined && { instructorId: filters.instructorId }),
      ...(filters?.status       !== undefined && { status:       filters.status }),
    },
    select: {
      id: true, title: true, slug: true, excerpt: true, thumbnail: true,
      price: true, pricing: true, paymentType: true, level: true, featured: true,
      predefinedAnalytics: true, status: true, duration: true,
      startDate: true, endDate: true,
      instructorId: true, categoryId: true,
      programLevelId: true, programFormatId: true, programPricingId: true,
      createdAt: true, updatedAt: true,
      submittedForReviewAt: true, submissionNote: true,
      // The list's "Instructors" column summarises these; without them it
      // always rendered "—".
      facilitators: true,
      instructor: {
        select: { id: true, email: true, profile: { select: { firstName: true, lastName: true } } },
      },
      category:       { include: { _count: { select: { courses: true } } } },
      programLevel:   { select: { id: true, name: true, slug: true } },
      programFormat:  { select: { id: true, name: true, slug: true } },
      programPricing: { select: { id: true, name: true, slug: true } },
      _count:         { select: { enrollments: true } },
    },
    orderBy: { createdAt: "desc" },
  })
  return rows as unknown as ProgramListRow[]
}

export type ProgramCardRow = {
  slug:        string
  title:       string
  duration:    string | null
  thumbnail:   string | null
  price:       number
  level:       CourseLevel
  rating:      number | null
  reviewCount: number | null
  category:    { name: string } | null
}

export async function getProgramCards(filters?: {
  categoryId?:   string
  instructorId?: string
  status?:       CourseStatus
}): Promise<ProgramCardRow[]> {
  return db.course.findMany({
    where: {
      ...(filters?.categoryId   !== undefined && { categoryId:   filters.categoryId }),
      ...(filters?.instructorId !== undefined && { instructorId: filters.instructorId }),
      ...(filters?.status       !== undefined && { status:       filters.status }),
    },
    select: {
      slug: true, title: true, duration: true, thumbnail: true,
      price: true, level: true, rating: true, reviewCount: true,
      category: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  })
}

/** Slug and last edit of every published programme: all the sitemap and
 *  generateStaticParams need, without loading any content. */
export async function getPublishedProgramLinks(): Promise<{ slug: string; updatedAt: Date }[]> {
  return db.course.findMany({
    where:  { status: "PUBLISHED" },
    select: { slug: true, updatedAt: true },
    orderBy: { createdAt: "desc" },
  })
}

export async function getProgramsForListing(filters?: {
  categoryId?:   string
  level?:        CourseLevel
  featured?:     boolean
}): Promise<ProgramListingRow[]> {
  return db.course.findMany({
    where: {
      // AI-generated / unfinished drafts never appear on the public site
      status: "PUBLISHED",
      ...(filters?.categoryId !== undefined && { categoryId: filters.categoryId }),
      ...(filters?.level      !== undefined && { level:      filters.level      }),
      ...(filters?.featured   !== undefined && { featured:   filters.featured   }),
    },
    select: {
      id:          true,
      title:       true,
      slug:        true,
      excerpt:     true,
      thumbnail:   true,
      price:       true,
      pricing:     true,
      paymentType: true,
      level:       true,
      featured:    true,
      tagline:     true,
      duration:    true,
      format:      true,
      startDate:   true,
      endDate:     true,
      rating:      true,
      reviewCount: true,
      createdAt:   true,
      contentMinutes: true,
      instructor: {
        select: {
          email:   true,
          profile: { select: { firstName: true, lastName: true } },
        },
      },
      category:       { select: { id: true, name: true, slug: true } },
      programLevel:   { select: { id: true, name: true, slug: true } },
      programFormat:  { select: { id: true, name: true, slug: true } },
      programPricing: { select: { id: true, name: true, slug: true } },
      _count:         { select: { enrollments: true } },
    },
    orderBy: { createdAt: "desc" },
  })
}

export async function getProgramById(id: string): Promise<ProgramRow | null> {
  const row = await db.course.findUnique({ where: { id }, include: programInclude })
  return row as unknown as ProgramRow | null
}

export async function getProgramBySlug(slug: string): Promise<ProgramRow | null> {
  const row = await db.course.findUnique({ where: { slug }, include: programInclude })
  return row as unknown as ProgramRow | null
}

/** Creates a programme. It starts unassigned unless `input.instructorId` is
 *  given — an admin then assigns it for review with "Assign for review". The
 *  creator is no longer made its instructor by default. */
/** Several routes accept a programme's slug OR its id in the same URL
 *  segment. A slug equal to another programme's id would make those lookups
 *  resolve to the wrong programme, so it's refused outright. */
async function slugShadowsAnId(slug: string) {
  return !!(await db.course.findUnique({ where: { id: slug }, select: { id: true } }))
}

export async function createProgram(
  input: ProgramInput,
): Promise<ProgramServiceResult<ProgramRow>> {
  const slug     = input.slug ?? slugify(input.title)
  const existing = await db.course.findUnique({ where: { slug } })
  if (existing) return { success: false, error: "A program with this slug already exists." }
  if (await slugShadowsAnId(slug)) return { success: false, error: "That slug isn't allowed. Choose another." }

  const row = await db.course.create({
    data: {
      title:        input.title,
      slug,
      excerpt:      input.excerpt,
      thumbnail:    input.thumbnail    ?? null,
      price:        input.price        ?? 0,
      pricing:      input.pricing      ?? "free",
      paymentType:  input.paymentType  ?? null,
      level:        input.level        ?? "BEGINNER",
      featured:     input.featured     ?? false,
      manualReview: input.manualReview ?? false,
      predefinedAnalytics: input.predefinedAnalytics ?? false,
      status:       input.status       ?? "PUBLISHED",
      categoryId:   input.categoryId   ?? null,
      instructorId: input.instructorId ?? null,

      programLevelId:   input.programLevelId   ?? null,
      programFormatId:  input.programFormatId  ?? null,
      programPricingId: input.programPricingId ?? null,

      tagline:              input.tagline              ?? null,
      duration:             input.duration             ?? null,
      format:               input.format               ?? null,
      startDate:            input.startDate             ?? null,
      endDate:              input.endDate               ?? null,
      cohortSize:           input.cohortSize            ?? null,
      rating:               input.rating               ?? null,
      reviewCount:          input.reviewCount           ?? null,
      enrolledCount:        input.enrolledCount         ?? null,
      countriesCount:       input.countriesCount        ?? null,
      overview:             input.overview              ?? null,
      outlineIntro:         input.outlineIntro          ?? null,
      // Absent → the column default.
      ...(input.entryRequirements && { entryRequirements: input.entryRequirements }),
      welcomeNote:          input.welcomeNote           ?? null,
      targetAudience:       (input.targetAudience        ?? null) as never,
      learningObjectives:   (input.learningObjectives   ?? null) as never,
      curriculum:           (input.curriculum           ?? null) as never,
      contentMinutes:       curriculumMinutes(input.curriculum),
      whatIsIncluded:       (input.whatIsIncluded       ?? null) as never,
      faqs:                 (input.faqs                 ?? null) as never,
      facilitators:         (input.facilitators         ?? null) as never,

      gradingEnabled:          input.gradingEnabled          ?? false,
      quizWeight:              input.quizWeight              ?? 50,
      projectWeight:           input.projectWeight           ?? 50,
      passMark:                input.passMark                ?? 50,
      componentPassMark:       input.componentPassMark       ?? 50,
      maxQuizAttempts:         input.maxQuizAttempts         ?? 3,
      attemptCooldownHours:    input.attemptCooldownHours    ?? 24,
      maxProjectResubmissions: input.maxProjectResubmissions ?? 2,
    },
    include: programInclude,
  })
  bumpProgramsPublicCache()
  bumpProgramDetailCache(row.slug)
  return { success: true, data: row as unknown as ProgramRow }
}

export async function updateProgram(
  id:    string,
  input: Partial<ProgramInput>
): Promise<ProgramServiceResult<ProgramRow>> {
  const existing = await db.course.findUnique({ where: { id } })
  if (!existing) return { success: false, error: "Program not found." }

  if (input.slug && input.slug !== existing.slug) {
    const conflict = await db.course.findUnique({ where: { slug: input.slug } })
    if (conflict) return { success: false, error: "A program with this slug already exists." }
    if (await slugShadowsAnId(input.slug)) return { success: false, error: "That slug isn't allowed. Choose another." }
  }

  const row = await db.course.update({
    where: { id },
    data: {
      ...(input.title        !== undefined && { title:        input.title }),
      ...(input.slug         !== undefined && { slug:         input.slug }),
      ...(input.excerpt      !== undefined && { excerpt:      input.excerpt }),
      ...(input.thumbnail    !== undefined && { thumbnail:    input.thumbnail }),
      ...(input.price        !== undefined && { price:        input.price }),
      ...(input.pricing      !== undefined && { pricing:      input.pricing }),
      ...(input.paymentType  !== undefined && { paymentType:  input.paymentType }),
      ...(input.level        !== undefined && { level:        input.level }),
      ...(input.featured     !== undefined && { featured:     input.featured }),
      ...(input.manualReview !== undefined && { manualReview: input.manualReview }),
      ...(input.predefinedAnalytics !== undefined && { predefinedAnalytics: input.predefinedAnalytics }),
      ...(input.status       !== undefined && { status:       input.status }),
      ...(input.categoryId   !== undefined && { categoryId:   input.categoryId }),
      ...(input.instructorId !== undefined && { instructorId: input.instructorId }),

      ...(input.programLevelId   !== undefined && { programLevelId:   input.programLevelId }),
      ...(input.programFormatId  !== undefined && { programFormatId:  input.programFormatId }),
      ...(input.programPricingId !== undefined && { programPricingId: input.programPricingId }),

      ...(input.tagline             !== undefined && { tagline:             input.tagline }),
      ...(input.duration            !== undefined && { duration:            input.duration }),
      ...(input.format              !== undefined && { format:              input.format }),
      ...(input.startDate           !== undefined && { startDate:           input.startDate }),
      ...(input.endDate             !== undefined && { endDate:             input.endDate }),
      ...(input.cohortSize          !== undefined && { cohortSize:          input.cohortSize }),
      ...(input.rating              !== undefined && { rating:              input.rating }),
      ...(input.reviewCount         !== undefined && { reviewCount:         input.reviewCount }),
      ...(input.enrolledCount       !== undefined && { enrolledCount:       input.enrolledCount }),
      ...(input.countriesCount      !== undefined && { countriesCount:      input.countriesCount }),
      ...(input.overview            !== undefined && { overview:            input.overview }),
      ...(input.outlineIntro        !== undefined && { outlineIntro:        input.outlineIntro }),
      ...(input.entryRequirements   !== undefined && { entryRequirements:   input.entryRequirements }),
      ...(input.welcomeNote         !== undefined && { welcomeNote:         input.welcomeNote }),
      ...(input.targetAudience      !== undefined && { targetAudience:      input.targetAudience      as never }),
      ...(input.learningObjectives  !== undefined && { learningObjectives:  input.learningObjectives  as never }),
      ...(input.curriculum          !== undefined && { curriculum:          input.curriculum          as never, contentMinutes: curriculumMinutes(input.curriculum) }),
      ...(input.whatIsIncluded      !== undefined && { whatIsIncluded:      input.whatIsIncluded      as never }),
      ...(input.faqs                !== undefined && { faqs:                input.faqs                as never }),
      ...(input.facilitators        !== undefined && { facilitators:        input.facilitators        as never }),
      ...(input.gradingEnabled !== undefined && { gradingEnabled: input.gradingEnabled }),
      ...(input.quizWeight !== undefined && { quizWeight: input.quizWeight }),
      ...(input.projectWeight !== undefined && { projectWeight: input.projectWeight }),
      ...(input.passMark !== undefined && { passMark: input.passMark }),
      ...(input.componentPassMark !== undefined && { componentPassMark: input.componentPassMark }),
      ...(input.maxQuizAttempts !== undefined && { maxQuizAttempts: input.maxQuizAttempts }),
      ...(input.attemptCooldownHours !== undefined && { attemptCooldownHours: input.attemptCooldownHours }),
      ...(input.maxProjectResubmissions !== undefined && { maxProjectResubmissions: input.maxProjectResubmissions }),
    },
    include: programInclude,
  })
  bumpProgramsPublicCache()
  bumpProgramDetailCache(row.slug)
  // Slug changed — the old path would otherwise keep serving its last cached
  // render (stale content, or worse, staying "found" after it should 404).
  if (input.slug !== undefined && input.slug !== existing.slug) bumpProgramDetailCache(existing.slug)
  return { success: true, data: row as unknown as ProgramRow }
}

export async function deleteProgram(id: string): Promise<ProgramServiceResult<null>> {
  const existing = await db.course.findUnique({
    where:   { id },
    include: { _count: { select: { enrollments: true } } },
  })
  if (!existing) return { success: false, error: "Program not found." }

  const enrolled = (existing as unknown as { _count: { enrollments: number } })._count.enrollments
  if (enrolled > 0) {
    return {
      success: false,
      error:   `Cannot delete: ${enrolled} student(s) are enrolled in this program.`,
    }
  }

  await db.course.delete({ where: { id } })
  bumpProgramsPublicCache()
  bumpProgramDetailCache(existing.slug)
  return { success: true, data: null }
}

// ── Enrollments ──────────────────────────────────────────────────────────────

export async function getProgramEnrollments(programId: string): Promise<EnrollmentRow[]> {
  const rows = await db.enrollment.findMany({
    where: { courseId: programId },
    include: {
      user: {
        select: {
          id:      true,
          email:   true,
          profile: { select: { firstName: true, lastName: true } },
        },
      },
    },
    orderBy: { enrolledAt: "desc" },
  })
  return rows as unknown as EnrollmentRow[]
}

export async function enrollInProgram(
  userId:   string,
  courseId: string,
  opts:     { paid?: boolean } = {},
): Promise<ProgramServiceResult<{ id: string }>> {
  const existing = await db.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
  })
  if (existing) return { success: false, error: "Already enrolled in this program." }

  // Programs with manual review stay closed until an administrator approves.
  const course = await db.course.findUnique({ where: { id: courseId }, select: { manualReview: true } })
  const pending = !!course?.manualReview
  const now = new Date()
  const row = await db.enrollment.create({
    data:   { userId, courseId, status: pending ? "PENDING_REVIEW" : "ACTIVE", enrolledAt: now, accessEndsAt: accessEndDate(now) },
    select: { id: true },
  })
  notifySafely(() => notifyEnrolment({ userId, courseId, paid: opts.paid, pending }))
  void sendEnrollmentConfirmation(row.id)
  return { success: true, data: row }
}

/** Published programmes with their facilitators, for the public page's
 *  "Meet your instructors" cards: each facilitator's programme count, rating
 *  and profile list come from the programmes that name them. Narrow select —
 *  the facilitators JSON plus what a programme row in the profile needs. */
export async function getPublishedProgramFacilitators() {
  return db.course.findMany({
    where:  { status: "PUBLISHED" },
    select: {
      slug: true, title: true, duration: true, level: true, price: true,
      rating: true, reviewCount: true, facilitators: true,
    },
  })
}

/** The minimum the learner's hot paths need (ticking a lesson, answering a
 *  quiz): no relations, no counts, no marketing JSON. getProgramBySlug loads
 *  the full row plus two COUNT aggregates — wasted work on every click. */
export async function getProgramCoreBySlug(slug: string) {
  return db.course.findUnique({ where: { slug }, select: { id: true, curriculum: true } })
}
