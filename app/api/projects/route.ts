import { NextRequest, NextResponse } from "next/server"
import {
  createProject,
  getProjects,
  getProjectDivisions,
  getProjectDepartments,
  getProjectServiceList,
  ProjectStatus,
} from "@/services/project.service"
import { projectCreateSchema } from "@/lib/validators/project"
import { slugify } from "@/lib/slug"
import { requireApiRole } from "@/lib/guard"

function toDate(v: string | null | undefined): Date | null | undefined {
  if (v === undefined) return undefined
  if (v === null || v === "") return null
  return new Date(v)
}

/** GET /api/projects — list projects + taxonomy bundles for the admin page (admin only)
 *
 *  Returns everything the admin Projects screen needs in a single round-trip:
 *  projects (with relations), divisions, departments and services lists with
 *  per-row project counts. Mirrors /api/projects/public but exposes the full
 *  ProjectRow shape (e.g. the story sections) for the edit drawer.
 */
export async function GET(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const { searchParams } = req.nextUrl
    const statusRaw = searchParams.get("status") ?? undefined

    const [projects, divisions, departments, services] = await Promise.all([
      getProjects({
        ...(statusRaw && { status: statusRaw as ProjectStatus }),
      }),
      getProjectDivisions(),
      getProjectDepartments(),
      getProjectServiceList(),
    ])

    return NextResponse.json({ projects, divisions, departments, services })
  } catch (error) {
    console.error("[GET /api/projects]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** POST /api/projects — create a project (admin only) */
export async function POST(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const body   = await req.json()
    const parsed = projectCreateSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      )
    }

    const input = parsed.data
    const slug  = input.slug ?? slugify(input.title)

    const result = await createProject({
      ...input,
      slug,
      startDate: toDate(input.startDate),
      endDate:   toDate(input.endDate),
    })
    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 409 })
    }

    return NextResponse.json({ project: result.data }, { status: 201 })
  } catch (error) {
    console.error("[POST /api/projects]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
