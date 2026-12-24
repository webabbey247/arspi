import { NextRequest, NextResponse } from "next/server"
import { getProjectById, getProjectBySlug, updateProject, deleteProject } from "@/services/project.service"
import { projectUpdateSchema } from "@/lib/validators/project"
import { slugify } from "@/lib/slug"
import { requireApiRole } from "@/lib/guard"

function toDate(v: string | null | undefined): Date | null | undefined {
  if (v === undefined) return undefined
  if (v === null || v === "") return null
  return new Date(v)
}

type Context = { params: Promise<{ id: string }> }

/** GET /api/projects/[id] — fetch single project (admin only) */
export async function GET(_req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const { id }  = await params
    const project = await getProjectBySlug(id) ?? await getProjectById(id)
    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 })
    }

    return NextResponse.json({ project })
  } catch (error) {
    console.error("[GET /api/projects/[id]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** PUT /api/projects/[id] (admin only) */
export async function PUT(req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const { id } = await params
    const body   = await req.json()
    const parsed = projectUpdateSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      )
    }

    const input = parsed.data
    if (input.title && !input.slug) input.slug = slugify(input.title)

    const result = await updateProject(id, {
      ...input,
      startDate: toDate(input.startDate),
      endDate:   toDate(input.endDate),
    })
    if (!result.success) {
      const status = result.error === "Project not found." ? 404 : 409
      return NextResponse.json({ error: result.error }, { status })
    }

    return NextResponse.json({ project: result.data })
  } catch (error) {
    console.error("[PUT /api/projects/[id]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** DELETE /api/projects/[id] (admin only) */
export async function DELETE(_req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const { id }  = await params
    const result  = await deleteProject(id)
    if (!result.success) {
      const status = result.error === "Project not found." ? 404 : 409
      return NextResponse.json({ error: result.error }, { status })
    }

    return new NextResponse(null, { status: 204 })
  } catch (error) {
    console.error("[DELETE /api/projects/[id]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
