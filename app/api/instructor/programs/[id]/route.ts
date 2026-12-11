import { NextRequest, NextResponse } from "next/server"
import { recomputeCourseGradesForAll } from "@/services/assessment.service"
import { getSession } from "@/lib/session"
import { getProgramById, getProgramBySlug, updateProgram, slugify } from "@/services/program.service"
import { instructorProgramSchema } from "@/lib/program-edit"
import { activeLearnerCount } from "@/services/program-revision.service"
import { resolveFacilitatorSelection } from "@/services/facilitator.service"

const updateSchema = instructorProgramSchema

type Context = { params: Promise<{ id: string }> }

async function assertOwnership(id: string, instructorId: string) {
  const program = await getProgramBySlug(id) ?? await getProgramById(id)
  if (!program) return { ok: false as const, status: 404, error: "Program not found." }
  if (program.instructorId !== instructorId) return { ok: false as const, status: 403, error: "Forbidden" }
  return { ok: true as const, program }
}

/** GET /api/instructor/programs/[id] */
export async function GET(_req: NextRequest, { params }: Context) {
  try {
    const session = await getSession()
    if (!session || session.role !== "INSTRUCTOR") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    const { id } = await params
    const check  = await assertOwnership(id, session.sub)
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status })
    return NextResponse.json({ program: check.program })
  } catch (error) {
    console.error("[GET /api/instructor/programs/[id]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** PUT /api/instructor/programs/[id] */
export async function PUT(req: NextRequest, { params }: Context) {
  try {
    const session = await getSession()
    if (!session || session.role !== "INSTRUCTOR") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    const { id }  = await params
    const check   = await assertOwnership(id, session.sub)
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status })

    // A live programme is edited through an edit request, which an admin
    // approves before it replaces what learners and visitors see.
    if (check.program.status === "PUBLISHED") {
      const active = await activeLearnerCount(check.program.id)
      return NextResponse.json({
        error: active > 0
          ? "This programme is live with active learners. Use Request edit to propose a minor change."
          : "This programme is live. Your changes go through an edit request for an administrator to approve.",
        code: "EDIT_REQUEST_REQUIRED",
      }, { status: 409 })
    }

    const body   = await req.json()
    const parsed = updateSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      )
    }

    const input = parsed.data
    // Directory picks are re-read from the directory, not trusted as sent.
    input.facilitators = await resolveFacilitatorSelection(input.facilitators)
    if (input.title && !input.slug) input.slug = slugify(input.title)

    // Always write to the programme that passed the ownership check. The URL
    // segment may be a slug OR an id, so it must never be used as the write
    // target: a slug set to another programme's id would redirect the update.
    const programId = check.program.id
    const result = await updateProgram(programId, input)
    if (!result.success) {
      const status = result.error === "Program not found." ? 404 : 409
      return NextResponse.json({ error: result.error }, { status })
    }

    // A curriculum edit can change what's graded (a block flagged as the final
    // project, assignments added or removed), so refresh learners' grades.
    if (input.curriculum !== undefined && result.data.gradingEnabled) {
      await recomputeCourseGradesForAll(programId).catch(e => console.error("[grade recompute]", e))
    }
    return NextResponse.json({ program: result.data })
  } catch (error) {
    console.error("[PUT /api/instructor/programs/[id]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** DELETE /api/instructor/programs/[id] — disabled. An instructor edits and
 *  submits the programmes assigned to them; deleting is for admins. */
export async function DELETE() {
  return NextResponse.json({ error: "Only an administrator can delete a programme." }, { status: 403 })
}
