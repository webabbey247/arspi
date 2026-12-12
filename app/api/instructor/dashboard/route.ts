import { NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { getInstructorDashboard } from "@/services/dashboard.service"

/** GET /api/instructor/dashboard — see getInstructorDashboard for what it returns. */
export async function GET() {
  try {
    const guard = await requireApiRole("INSTRUCTOR")
    if (!guard.ok) return guard.response
    return NextResponse.json(await getInstructorDashboard(guard.session.sub))
  } catch (error) {
    console.error("[GET /api/instructor/dashboard]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
