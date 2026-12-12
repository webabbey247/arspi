import { NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { getStudentDashboard } from "@/services/dashboard.service"

/** GET /api/student/dashboard — see getStudentDashboard for what it returns. */
export async function GET() {
  try {
    const guard = await requireApiRole("USER")
    if (!guard.ok) return guard.response
    return NextResponse.json(await getStudentDashboard(guard.session))
  } catch (error) {
    console.error("[GET /api/student/dashboard]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
