import { NextRequest, NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { teamCategorySchema } from "@/lib/validators/team"
import { TEAM_CATEGORY_NOT_FOUND, deleteTeamCategory, updateTeamCategory } from "@/services/team.service"

type Context = { params: Promise<{ id: string }> }

const failure = (error: string) =>
  NextResponse.json({ error }, { status: error === TEAM_CATEGORY_NOT_FOUND ? 404 : 409 })

/** PUT /api/admin/team/categories/[id] — rename or reorder a category (admin only) */
export async function PUT(req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const parsed = teamCategorySchema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 })
    }
    const { id } = await params
    const result = await updateTeamCategory(id, parsed.data)
    if (!result.success) return failure(result.error)
    return NextResponse.json({ category: result.data })
  } catch (error) {
    console.error("[PUT /api/admin/team/categories/[id]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** DELETE /api/admin/team/categories/[id] — delete an unused category (admin only) */
export async function DELETE(_req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const { id } = await params
    const result = await deleteTeamCategory(id)
    if (!result.success) return failure(result.error)
    return new NextResponse(null, { status: 204 })
  } catch (error) {
    console.error("[DELETE /api/admin/team/categories/[id]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
