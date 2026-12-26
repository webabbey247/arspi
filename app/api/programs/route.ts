import { NextRequest, NextResponse } from "next/server"
import { activeLearnerCounts } from "@/services/program-revision.service"
import { createProgram, CourseLevel, getProgramList } from "@/services/program.service"
import { z } from "zod"
import { resolveFacilitatorSelection } from "@/services/facilitator.service"
import { slugify } from "@/lib/slug"
import { gradingWeightsError } from "@/lib/grading-weights"
import { requireApiRole } from "@/lib/guard"

const facilitatorSchema = z.object({
  // Set when picked from the directory; the server refreshes the rest from it.
  facilitatorId: z.string().max(64).optional(),
  name:        z.string().min(1),
  imageUrl:    z.string().nullable().optional(),
  title:       z.string().min(1),
  bio:         z.string().min(1),
  credentials: z.string().nullable().optional(),
})

const createSchema = z.object({
  title:        z.string().min(3).max(255),
  slug:         z
    .string().min(2).max(255)
    .check(z.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase with hyphens only"))
    .optional(),
  excerpt:      z.string().min(10),
  thumbnail:    z.string().nullable().optional(),
  pricing:      z.enum(["free", "paid"]).optional(),
  paymentType:  z.string().nullable().optional(),
  price:        z.number().min(0).optional(),
  level:        z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional(),
  featured:     z.boolean().optional(),
  manualReview: z.boolean().optional(),
  predefinedAnalytics: z.boolean().optional(),
  status:       z.enum(["DRAFT", "PUBLISHED"]).optional(),
  categoryId:   z.string().nullable().optional(),

  // Lookup-table relations (Levels / Formats / Pricing tabs)
  programLevelId:   z.string().nullable().optional(),
  programFormatId:  z.string().nullable().optional(),
  programPricingId: z.string().nullable().optional(),

  // Extended programme details
  tagline:        z.string().nullable().optional(),
  duration:       z.string().nullable().optional(),
  format:         z.string().nullable().optional(),
  startDate:      z.string().nullable().optional(),
  endDate:        z.string().nullable().optional(),
  cohortSize:     z.number().int().positive().nullable().optional(),
  rating:         z.number().min(0).max(5).nullable().optional(),
  reviewCount:    z.number().int().min(0).nullable().optional(),
  enrolledCount:  z.number().int().min(0).nullable().optional(),
  countriesCount: z.number().int().min(0).nullable().optional(),

  // Rich content (JSON)
  overview:           z.string().nullable().optional(),
  outlineIntro:       z.string().max(5000).nullable().optional(),
  entryRequirements:  z.string().trim().min(1).max(1000).optional(),
  /** Course-home welcome (rich text). The editor suggests 150 to 300 words. */
  welcomeNote:        z.string().max(20000).nullable().optional(),
  targetAudience:     z.array(z.string()).nullable().optional(),
  learningObjectives: z.array(z.string()).nullable().optional(),
  curriculum:         z.array(z.object({
    id:    z.string().optional(),
    title: z.string(),
    desc:  z.string().nullable().optional(),
    lessons: z.array(z.object({
      id:          z.string().optional(),
      title:       z.string(),
      description: z.string().nullable().optional(),
      /** Optional rich-text intro shown above the lesson content. */
      orientation: z.string().nullable().optional(),
      // z.any() already carries `variants` through; spelled out here only as a
      // reminder that quiz blocks now hold alternative phrasings.
      blocks:      z.array(z.any()).optional(),
      /** Author's own runtime estimate; blank means derive it from the
       *  content (lib/lesson-duration.ts). Used by the study scheduler. */
      estimatedMinutes: z.number().int().min(1).max(600).nullable().optional(),
      /** Planning metadata from the AI chapter agent. These must be listed:
       *  zod strips unknown keys, so leaving them out silently dropped them on
       *  every save and broke "regenerate this lesson" after a reload. */
      focus:        z.enum(["teach", "practice", "assess", "reflect"]).optional(),
      brief:        z.string().optional(),
      mustCover:    z.array(z.string()).optional(),
      mustNotCover: z.array(z.string()).optional(),
    })).optional(),
  })).nullable().optional(),
  whatIsIncluded:     z.array(z.string()).nullable().optional(),
  faqs:               z.array(z.object({ q: z.string(), a: z.string() })).nullable().optional(),

  // Facilitators (replaces standalone instructor columns)
  facilitators:       z.array(facilitatorSchema).nullable().optional(),

  /** Assessment & grading policy (services/assessment.service.ts). */
  gradingEnabled:          z.boolean().optional(),
  quizWeight:              z.number().int().min(0).max(100).optional(),
  projectWeight:           z.number().int().min(0).max(100).optional(),
  passMark:                z.number().int().min(0).max(100).optional(),
  componentPassMark:       z.number().int().min(0).max(100).optional(),
  maxQuizAttempts:         z.number().int().min(0).max(20).optional(),
  attemptCooldownHours:    z.number().int().min(0).max(168).optional(),
  maxProjectResubmissions: z.number().int().min(0).max(20).optional(),

})

/** GET /api/programs — list all programs (admin only) */
export async function GET(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const { searchParams } = req.nextUrl
    const categoryId  = searchParams.get("categoryId") ?? undefined
    const levelRaw    = searchParams.get("level")       ?? undefined
    const featuredRaw = searchParams.get("featured")

    // Narrow by design — see ProgramListRow. Editing re-fetches by id.
    const programs = await getProgramList({
      ...(categoryId           && { categoryId }),
      ...(levelRaw             && { level: levelRaw as CourseLevel }),
      ...(featuredRaw !== null && { featured: featuredRaw === "true" }),
    })

    // Learners tied to each programme: while above zero it can't be archived.
    const activeBy = await activeLearnerCounts(programs.map(p => p.id))
    return NextResponse.json({
      programs: programs.map(p => ({ ...p, activeLearners: activeBy.get(p.id) ?? 0 })),
    })
  } catch (error) {
    console.error("[GET /api/programs]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** POST /api/programs — create a new program (admin only) */
export async function POST(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const body   = await req.json()
    const parsed = createSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      )
    }

    const weightsError = gradingWeightsError(parsed.data)
    if (weightsError) return NextResponse.json({ error: weightsError }, { status: 400 })

    const input = parsed.data
    // Directory picks are re-read from the directory, not trusted as sent.
    input.facilitators = await resolveFacilitatorSelection(input.facilitators)
    const slug  = input.slug ?? slugify(input.title)

    const result = await createProgram({ ...input, slug })
    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 409 })
    }

    return NextResponse.json({ program: result.data }, { status: 201 })
  } catch (error) {
    console.error("[POST /api/programs]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
