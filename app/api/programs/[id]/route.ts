import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { activeLearnerCount } from "@/services/program-revision.service"
import { recomputeCourseGradesForAll } from "@/services/assessment.service"
import { onProgramPublished } from "@/services/program-review.service"
import { getProgramById, getProgramBySlug, updateProgram, deleteProgram } from "@/services/program.service"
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

const updateSchema = z.object({
  title:        z.string().min(3).max(255).optional(),
  slug:         z
    .string().min(2).max(255)
    .check(z.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase with hyphens only"))
    .optional(),
  excerpt:      z.string().min(10).optional(),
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

type Context = { params: Promise<{ id: string }> }

/** GET /api/programs/[id] — fetch a single program (admin only) */
export async function GET(_req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const { id } = await params
    const program = await getProgramBySlug(id) ?? await getProgramById(id)
    if (!program) {
      return NextResponse.json({ error: "Program not found." }, { status: 404 })
    }

    return NextResponse.json({ program })
  } catch (error) {
    console.error("[GET /api/programs/[id]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** PUT /api/programs/[id] — update a program (admin only) */
export async function PUT(req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const { id }  = await params
    const body    = await req.json()
    const parsed  = updateSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      )
    }

    const weightsError = gradingWeightsError(parsed.data)
    if (weightsError) return NextResponse.json({ error: weightsError }, { status: 400 })

    const input = parsed.data

    // A live programme with learners on it can't be taken off the site:
    // they'd lose access mid-course.
    if (input.status && input.status !== "PUBLISHED") {
      const current = await db.course.findUnique({ where: { id }, select: { status: true } })
      if (current?.status === "PUBLISHED") {
        const active = await activeLearnerCount(id)
        if (active > 0) {
          return NextResponse.json({
            error: `This program can't be archived: ${active} active or paid learner${active === 1 ? " is" : "s are"} still taking it.`,
          }, { status: 409 })
        }
      }
    }

    // Directory picks are re-read from the directory, not trusted as sent.
    input.facilitators = await resolveFacilitatorSelection(input.facilitators)
    if (input.title && !input.slug) {
      input.slug = slugify(input.title)
    }

    const result = await updateProgram(id, input)
    if (!result.success) {
      const status = result.error === "Program not found." ? 404 : 409
      return NextResponse.json({ error: result.error }, { status })
    }

    // A curriculum edit can change what's graded (a block flagged as the final
    // project, assignments added or removed), so refresh learners' grades.
    if (input.curriculum !== undefined && result.data.gradingEnabled) {
      await recomputeCourseGradesForAll(id).catch(e => console.error("[grade recompute]", e))
    }

    // Publishing is the admin's approval: close any pending submission and
    // tell the instructor who submitted it.
    if (input.status === "PUBLISHED") {
      await onProgramPublished(id).catch(e => console.error("[program approval notice]", e))
    }

    return NextResponse.json({ program: result.data })
  } catch (error) {
    console.error("[PUT /api/programs/[id]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** DELETE /api/programs/[id] — delete a program (admin only) */
export async function DELETE(_req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const { id }  = await params
    const result  = await deleteProgram(id)
    if (!result.success) {
      const status = result.error === "Program not found." ? 404 : 409
      return NextResponse.json({ error: result.error }, { status })
    }

    return new NextResponse(null, { status: 204 })
  } catch (error) {
    console.error("[DELETE /api/programs/[id]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
