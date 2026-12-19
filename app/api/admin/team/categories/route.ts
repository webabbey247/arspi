import { NextRequest, NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { teamCategorySchema } from "@/lib/validators/team"
import { createTeamCategory, getTeamCategories } from "@/services/team.service"

/** GET /api/admin/team/categories — every team category, in page order (admin only) */
export async function GET() {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    return NextResponse.json({ categories: await getTeamCategories() })
  } catch (error) {
    console.error("[GET /api/admin/team/categories]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** POST /api/admin/team/categories — create a category (admin only) */
export async function POST(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const parsed = teamCategorySchema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 })
    }
    const result = await createTeamCategory(parsed.data)
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 409 })
    return NextResponse.json({ category: result.data }, { status: 201 })
  } catch (error) {
    console.error("[POST /api/admin/team/categories]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
